"""Build a static site from Markdown content into docs/."""
import argparse
import hashlib
import math
import shutil
from pathlib import Path

import markdown                      # converts Markdown text -> HTML
import yaml                          # parses front matter and home.yml
from jinja2 import Environment, FileSystemLoader  # fills HTML templates with data

from riverweb import load_web        # our own files: the map of the web,
from stories import load_stories     # the case studies,
from themes import load_themes       # colors and fonts,
from water import meander, wave      # and the wavy edges and timelines

ROOT = Path(__file__).parent
CASES = ROOT / "content" / "case-studies"   # one .yml per case study
PROBLEMS = ROOT / "content" / "problems.yml"  # the problems and stages
PAGES = ROOT / "content" / "pages"          # researchers, practitioners, about
HOME = ROOT / "content" / "home.yml"        # landing-page wording
SITE = ROOT / "content" / "site.yml"        # site name and menu, used everywhere
WEB = ROOT / "content" / "web.yml"          # technologies and ideas on the web
CONNECT = ROOT / "content" / "connect.yml"  # choices on the interest form
THEMES = ROOT / "content" / "themes.yml"    # color palettes and font sets
OUT = ROOT / "docs"                         # GitHub Pages will serve this folder

# --- Command-line option -----------------------------------------------
# Local preview:  python build.py                              (base = "")
# GitHub Pages:   python build.py --base-url /SynBio-lab2field
parser = argparse.ArgumentParser()
parser.add_argument("--base-url", default="")
# Preview copies: python build.py --looks                      (every palette and font)
parser.add_argument("--looks", action="store_true",
                    help='add the "Try a look" panel, whatever site.yml says')
args = parser.parse_args()


def load_markdown(path: Path, env: Environment, base_url: str) -> dict:
    """Read one .md file; return its front matter plus the rendered HTML body.

    Used for the ordinary pages: a YAML block between '---' lines, then
    Markdown. (Case studies are all YAML, and stories.py loads them.)
    """
    text = path.read_text(encoding="utf-8")
    # The file starts with '---', so splitting at most twice gives:
    # ['', front_matter, body]
    _, front, body = text.split("---", 2)
    item = yaml.safe_load(front)                 # dict: title, summary, ...

    # Treat the body as a tiny Jinja template FIRST, so that
    # {{ base_url }} inside the .md file (image paths, links) gets filled in.
    # Because of this, never write a literal "{{" or "{%" in content files.
    body = env.from_string(body).render(base_url=base_url)

    item["html"] = markdown.markdown(body)       # Markdown -> HTML
    item["slug"] = path.stem                     # filename becomes the URL
    return item


def load_yaml(path: Path) -> dict:
    """Read one .yml file and return it as a plain dict."""
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def base_pairs(sequence: str) -> list[tuple[str, str]]:
    """Pair each DNA letter with its partner: "GCT" -> [("G","C"), ("C","G"), ("T","A")]."""
    partner = {"A": "T", "T": "A", "C": "G", "G": "C"}
    return [(base, partner[base]) for base in sequence]


def partner_spots(count: int = 15) -> list[tuple[int, int]]:
    """Where to put the vaccine hub's partners: evenly around an ellipse.

    Used by templates/drawings/mrna.svg, whose center is at (300, 190).
    """
    spots = []
    for i in range(count):
        angle = 2 * math.pi * i / count - math.pi / 2     # start at the top
        spots.append((round(300 + 255 * math.cos(angle)),
                      round(190 + 155 * math.sin(angle))))
    return spots


def static_version(extra: str) -> str:
    """Return a short fingerprint of all the CSS and JavaScript.

    `extra` is the CSS made by themes.py, which is not a file in static/.

    Templates add it to links, as in style.css?v=3f2a9c01. When a file changes,
    the fingerprint changes, the address changes, and browsers have to fetch
    the new file instead of showing an old copy they saved earlier.
    """
    fingerprint = hashlib.sha256(extra.encode())
    for path in sorted((ROOT / "static").rglob("*")):
        if path.suffix in (".css", ".js"):
            fingerprint.update(path.read_bytes())
    return fingerprint.hexdigest()[:8]


def write_page(env: Environment, template: str, out_path: Path, **context) -> None:
    """Render one template with the given data and save it to out_path.

    **context collects any extra keyword arguments into a dict, so each call
    can pass different data (page=..., studies=..., etc.).
    """
    html = env.get_template(template).render(**context)
    out_path.write_text(html, encoding="utf-8")


def main() -> None:
    env = Environment(loader=FileSystemLoader(ROOT / "templates"))
    base = args.base_url

    site = load_yaml(SITE)
    if args.looks:
        site["look"]["switcher"] = True
    themes = load_themes(THEMES, site["look"])

    # "Globals" are visible in every template without passing them each time.
    env.globals.update(
        site=site, base_url=base, themes=themes,
        version=static_version(themes["css"]),
        waves={"back": wave(crests=3, height=34, phase=1), "front": wave(crests=4, height=28, phase=0)},
        partner_spots=partner_spots(),
        rivers={"left": meander("left"), "right": meander("right")},
    )

    # Case studies, sorted by their `order:`, plus the problems they belong to
    sorting = load_yaml(PROBLEMS)                # {"problems": [...], "stages": [...]}
    studies = load_stories(CASES, sorting["problems"])
    env.globals.update(sorting)                  # visible in every template

    pages = [load_markdown(p, env, base) for p in sorted(PAGES.glob("*.md"))]
    home = load_yaml(HOME)
    # The map of the web. Like the problems, it is visible in every template,
    # because several pages use it.
    env.globals["web"] = load_web(WEB, sorting, studies)

    # Start clean so deleted pages don't linger in the output
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / "case-studies").mkdir(parents=True)

    # Copy css/js/images across unchanged
    shutil.copytree(ROOT / "static", OUT / "static")

    # The colors and fonts, written by themes.py from content/themes.yml
    (OUT / "static" / "css" / "look.css").write_text(themes["css"], encoding="utf-8")

    # Empty marker file: tells GitHub Pages to serve the folder as-is
    # instead of processing it with Jekyll
    (OUT / ".nojekyll").touch()

    # Landing page
    write_page(env, "index.html", OUT / "index.html",
               studies=studies, home=home,
               pairs=base_pairs(home["strands"]["sequence"]))

    # The big web, and the interest form with the same web underneath it
    write_page(env, "web.html", OUT / "web.html")
    write_page(env, "connect.html", OUT / "connect.html", form=load_yaml(CONNECT))

    # Case-study index at /case-studies/index.html
    write_page(env, "case_index.html", OUT / "case-studies" / "index.html")

    # One page per case study
    for s in studies:
        write_page(env, "case_study.html",
                   OUT / "case-studies" / f"{s['slug']}.html",
                   study=s)

    # One page per file in content/pages/ -> docs/researchers.html, etc.
    # (The practitioners page shows case cards, which come from `problems`.)
    for p in pages:
        write_page(env, "page.html", OUT / f"{p['slug']}.html",
                   page=p)


if __name__ == "__main__":
    main()
