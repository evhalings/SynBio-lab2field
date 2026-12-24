"""Load the case studies: one YAML file per story.

A story is a list of SCENES. Each scene has a `kind`, and each kind has a
matching template in templates/scenes/, so

    - kind: timeline        is drawn by   templates/scenes/timeline.html

To invent a new kind of scene, add one template there and use its name.

This file does three jobs:
  1. read the YAML
  2. turn the Markdown inside it into HTML
  3. number the references, so that "[@ekas]" in the text becomes a small "4"
     linking to the fourth source at the bottom of the page
It stops the build with a clear message if a reference has a typo, if a source
is listed but never used, or if a scene kind doesn't exist.
"""
import re
from pathlib import Path

import markdown
import yaml

SCENES = Path(__file__).parent / "templates" / "scenes"

# "[@ekas]" -> the part in (...) is the source's id: letters, digits, _ or -
CITATION = re.compile(r"\s?\[@([\w-]+)\]")

# Fields that are instructions for the templates, not words for the reader.
# They are left exactly as written.
PLAIN = {"kind", "image", "alt", "drawing", "tone", "url", "date"}


def to_html(text: str) -> str:
    """Markdown -> HTML. A single paragraph loses its <p>...</p> wrapper.

    That lets the same function serve a one-line caption, which sits inside
    another tag, and a text of several paragraphs, which needs its <p> tags.
    """
    html = markdown.markdown(text)
    if html.count("<p>") == 1 and html.startswith("<p>") and html.endswith("</p>"):
        html = html[len("<p>"):-len("</p>")]
    return html


def load_story(path: Path) -> dict:
    """Read one case study and return it as a dict, ready for the templates."""
    study = yaml.safe_load(path.read_text(encoding="utf-8"))
    study["slug"] = path.stem                    # rosalind.yml -> "rosalind"
    sources = study["sources"]                   # {id: {text, url, note}}
    numbers = {}                                 # {id: 1, id: 2, ...}, filled below

    def cite(match: re.Match) -> str:
        """Replace one "[@id]" with its number. Called by re.sub for each match."""
        source = match.group(1)
        if source not in sources:
            raise ValueError(f"{path.name}: [@{source}] is not in this file's sources")
        # setdefault returns the number this source already has. If it has none,
        # it stores the next free one first. So sources are numbered in the
        # order in which a reader meets them.
        number = numbers.setdefault(source, len(numbers) + 1)
        return (f'<sup class="cite"><a href="#source-{number}" '
                f'aria-label="Source {number}">{number}</a></sup>')

    def convert(value, key=""):
        """Walk through nested dicts and lists, converting every string inside."""
        if isinstance(value, dict):
            return {k: convert(v, k) for k, v in value.items()}
        if isinstance(value, list):
            return [convert(item, key) for item in value]
        if isinstance(value, str) and key not in PLAIN:
            return CITATION.sub(cite, to_html(value))
        return value                             # numbers, and the PLAIN fields

    for scene in study["story"]:
        if not (SCENES / f"{scene['kind']}.html").exists():
            raise ValueError(f"{path.name}: there is no scene kind {scene['kind']!r}")

    # In page order, so that the numbering runs down the page
    for field in ("stage_note", "story", "takeaways"):
        study[field] = convert(study[field])

    unused = set(sources) - set(numbers)
    if unused:
        raise ValueError(f"{path.name}: sources never cited: {', '.join(sorted(unused))}")

    # `numbers` was filled in reading order, so this list is already sorted
    study["sources"] = [sources[source] for source in numbers]
    return study


def load_stories(folder: Path, problems: list[dict]) -> list[dict]:
    """Load every story, sorted, and connect each one to its neighbors.

    `problems` comes from content/problems.yml. Each problem gets a `studies`
    list, and each study gets:
      prev, next   its neighbors in the order, or None at either end
      partner      the other case that tackles the same problem
    """
    studies = sorted((load_story(p) for p in folder.glob("*.yml")),
                     key=lambda study: study["order"])
    by_id = {problem["id"]: problem for problem in problems}
    for problem in problems:
        problem["studies"] = []

    for i, study in enumerate(studies):
        study["prev"] = studies[i - 1] if i > 0 else None
        study["next"] = studies[i + 1] if i < len(studies) - 1 else None
        study["problem"] = by_id[study["problem"]]     # id -> the whole dict
        study["problem"]["studies"].append(study)

    for study in studies:
        others = [s for s in study["problem"]["studies"] if s is not study]
        study["partner"] = others[0] if others else None
    return studies
