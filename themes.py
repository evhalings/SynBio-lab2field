"""Turn content/themes.yml into CSS, and check that every palette is readable.

HOW THE COLORS REACH THE PAGE
  1. themes.yml says  lifted -> link: "#1C636B"
  2. css_for() writes  :root { --link: #1C636B; ... }
  3. style.css says    a { color: var(--link); }
So the stylesheet never mentions an actual color, and swapping the palette
swaps every color at once.

THE LOOK SWITCHER
With `switcher: true` in content/site.yml, or `python build.py --looks`, the CSS holds every palette and
font set, and a small panel on the page picks between them. Without it,
only the chosen look is written, so visitors do not download the others.
"""
from pathlib import Path

import yaml

# Which text sits on which background, and the contrast it needs. 4.5 is the
# accessibility standard (WCAG AA) for normal text; 3 is for large text and
# for shapes that carry meaning.
PAIRS = [
    ("text", "page", 4.5), ("text", "soft", 4.5), ("text", "tint", 4.5),
    ("heading", "page", 4.5), ("heading", "soft", 4.5), ("heading", "tint", 4.5),
    ("link", "page", 4.5), ("link", "soft", 4.5), ("link", "tint", 4.5),
    ("number", "page", 3), ("number", "soft", 3), ("number", "tint", 3),
    ("lime_text", "lime", 4.5), ("lime_text", "river", 3),      # buttons, and as they fill on hover
    ("join_text", "join", 4.5),
    ("head_text", "head", 4.5), ("head_accent", "head", 3),
    ("sky_text", "sky", 4.5), ("sky_accent", "sky", 3),
    ("band_text", "band", 4.5), ("band_accent", "band", 4.5),
    ("panel_text", "panel", 4.5), ("panel_accent", "panel", 4.5),
    ("deep_text", "deep", 4.5), ("deep_accent", "deep", 4.5),
]


def luminance(color: str) -> float:
    """How bright a color looks, from 0 (black) to 1 (white). WCAG formula."""
    total = 0
    for start, weight in ((1, 0.2126), (3, 0.7152), (5, 0.0722)):
        # "#1C636B"[1:3] is "1C", a base-16 number from 0 to 255
        c = int(color[start:start + 2], 16) / 255
        # Screens do not add light evenly; this undoes that
        c = c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
        total += weight * c                  # eyes notice green the most
    return total


def contrast(a: str, b: str) -> float:
    """1 means identical, 21 means black on white."""
    dark, light = sorted([luminance(a), luminance(b)])
    return (light + 0.05) / (dark + 0.05)


def fill_in(palette: dict) -> None:
    """Pages other than the homepage reuse the sky colors for their header,
    unless the palette names its own (Daybreak does).

    setdefault(key, value) sets a key only if the dict does not have it yet.
    """
    colors = palette["colors"]
    for part in ("", "_low", "_text", "_accent"):
        colors.setdefault("head" + part, colors["sky" + part])


def check(palettes: list[dict]) -> None:
    """Stop the build if any text would be hard to read."""
    problems = []
    for p in palettes:
        for front, back, needed in PAIRS:
            got = contrast(p["colors"][front], p["colors"][back])
            if got < needed:
                problems.append(f"{p['name']}: {front} on {back} is {got:.1f}, needs {needed}")
    if problems:
        raise ValueError("themes.yml has weak contrast:\n  " + "\n  ".join(problems))


def palette_rules(palette: dict) -> str:
    """{"band_text": "#F8F5EC"} -> "--band-text: #F8F5EC;" for each color."""
    return " ".join(f"--{job.replace('_', '-')}: {color};"
                    for job, color in palette["colors"].items())


def font_rules(fonts: dict) -> str:
    """The CSS variables for one font set, with a fallback font after each.

    fonts.get("title", x) means "the title setting, or x if there is none", so
    themes.yml only has to list what is unusual about a font set.
    """
    width = fonts.get("width", 100)
    lab, field = fonts.get("title_width", [width, width])
    return (f"--display: '{fonts['display']}', system-ui, sans-serif; "
            f"--body: '{fonts['body']}', system-ui, sans-serif; "
            f"--script: '{fonts.get('script', fonts['display'])}', system-ui, sans-serif; "
            f"--script-weight: {fonts.get('script_weight', 400)}; "
            f"--script-scale: {fonts.get('script_scale', fonts['scale'])}; "
            f"--script-case: {'none' if 'script' in fonts else fonts['case']}; "
            f"--title: '{fonts.get('title', fonts['display'])}', system-ui, sans-serif; "
            f"--title-scale: {fonts.get('title_scale', fonts['scale'])}; "
            f"--title-weight: {fonts.get('title_weight', fonts['weight'])}; "
            f"--title-stroke: {fonts.get('title_stroke', 0)}em; "
            f"--title-lab: {lab}; --title-field: {field}; --display-width: {width}%; "
            f"--display-weight: {fonts['weight']}; --display-case: {fonts['case']}; "
            f"--display-scale: {fonts['scale']}; --leading: {fonts['leading']};")


def pick(options: list[dict], wanted: str) -> dict:
    """Find one palette or font set by id, or explain what the choices are."""
    for option in options:
        if option["id"] == wanted:
            return option
    raise ValueError(f"site.yml asks for '{wanted}'. Choices: {[o['id'] for o in options]}")


def load_themes(path: Path, look: dict) -> dict:
    """Return the CSS text, the Google Fonts address, and the lists for the panel."""
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    for palette in data["palettes"]:
        fill_in(palette)
    check(data["palettes"])
    palette = pick(data["palettes"], look["palette"])
    fonts = pick(data["fonts"], look["fonts"])

    # The chosen look. :root means "the whole page".
    css = [f":root {{ {palette_rules(palette)} {font_rules(fonts)} }}"]
    used = [fonts]
    if look["switcher"]:
        # The others wait for <html data-palette="..."> to name them.
        # looks.js sets that attribute when someone picks one.
        css += [f'[data-palette="{p["id"]}"] {{ {palette_rules(p)} }}' for p in data["palettes"]]
        css += [f'[data-fonts="{f["id"]}"] {{ {font_rules(f)} }}' for f in data["fonts"]]
        used = data["fonts"]

    # Several font sets share a file (Karla), so keep each one once.
    # dict.fromkeys removes repeats and, unlike set(), keeps the order.
    families = dict.fromkeys(file for f in used for file in f["google"])
    return {
        "css": "\n".join(css),
        "font_url": "https://fonts.googleapis.com/css2?family=" + "&family=".join(families) + "&display=swap",
        "palettes": data["palettes"],
        "fonts": data["fonts"],
    }
