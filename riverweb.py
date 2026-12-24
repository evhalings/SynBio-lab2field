"""Turn content/web.yml into a map: rivers, stones and threads.

build.py calls load_web(). Everything is placed here, in Python, when the site
is built. The browser gets finished positions; static/js/web.js only reacts to
clicks.

THE MAP
  across   how far from the lab. Seven columns of equal width: two for ideas,
           then the five stages from content/problems.yml
  down     one river per problem
  stones   sit where their problem crosses their stage
  threads  one per technology, hanging from its button at the top and running
           down through every stone that uses it

TWO KINDS OF UNITS
  Down the page we use pixels, because text needs the same height on every
  screen. Across, we use percent, so the map stretches to fit the window. The
  drawing is WIDTH units wide, and the browser stretches it to the real width.
"""
import json
import math
from pathlib import Path

import yaml

WIDTH = 1400         # how many units wide the drawing is
TOP = 138            # room above the first river, for the stage names
LANE = 96            # height of one row of stones inside a river
GAP = 66             # space between two rivers, where the next title goes
SWAY = 13            # how far a river swings up and down


def check(data: dict, problems: list[dict], studies: dict) -> None:
    """Stop the build with a readable message if web.yml contradicts itself."""
    known = {
        "river": {p["id"] for p in problems},
        "threads": {t["id"] for t in data["technologies"]},
        "checks": {f["id"] for f in data["factors"]},
    }
    # Every id becomes an address such as web.html#water, so none may repeat
    ids = [s["id"] for s in data["stones"]] + [i for group in known.values() for i in group]
    repeated = {i for i in ids if ids.count(i) > 1}
    if repeated:
        raise ValueError(f"web.yml: these ids are used twice: {repeated}")

    for stone in data["stones"]:
        name = f"web.yml: '{stone['id']}'"
        if stone["id"] not in studies and "river" not in stone:
            raise ValueError(f"{name} is not a case study, so it needs a river, stage, title and text")
        for field in ("river", "threads", "checks"):
            # river is one id, threads a list, checks a dict. set() of a list or
            # a dict gives its items or its keys, so only river needs wrapping.
            used = {stone[field]} if field == "river" and field in stone else set(stone.get(field, []))
            if used - known[field]:
                raise ValueError(f"{name} has unknown {field}: {', '.join(used - known[field])}")

    missing = set(studies) - {s["id"] for s in data["stones"]}
    if missing:
        raise ValueError(f"web.yml: these case studies have no stone: {', '.join(sorted(missing))}")


def middle(x: float, river: dict) -> float:
    """The height of a river's middle line at position x. It sways like a wave.

    river["phase"] shifts the wave, so that the rivers don't move in step.
    """
    return river["y"] + SWAY * math.sin(x / WIDTH * 3 * math.pi + river["phase"])


def ribbon(river: dict, share: float) -> str:
    """The outline of one river, as an SVG path. It starts thin and grows.

    We walk along the top edge from left to right, then back along the bottom.
    share: 1 draws the full river, 0.5 a narrower one inside it.
    """
    top, bottom = [], []
    for x in range(-20, WIDTH + 21, 20):
        progress = min(max(x / WIDTH, 0), 1)             # 0 at the left, 1 at the right
        # Smoothly from 12% to 100% of the full width. t*t*(3-2t) is a gentle
        # S-shape: it starts and ends flat.
        grown = 0.12 + 0.88 * progress * progress * (3 - 2 * progress)
        half = river["half"] * grown * share
        # A small quick ripple on each bank, so that the edges look like water
        ripple = 3 * math.sin(x / 47 + river["phase"])
        y = middle(x, river)
        top.append(f"{x} {y - half + ripple:.1f}")
        bottom.append(f"{x} {y + half + ripple:.1f}")
    return f"M{' L'.join(top)} L{' L'.join(reversed(bottom))} Z"


def curve(start: tuple, end: tuple) -> str:
    """One piece of a thread: an S-curve between two points.

    "M x y" moves the pen; "C ..." draws a curve using two control points.
    Between stones side by side it leaves and arrives sideways, otherwise
    heading down.
    """
    (x1, y1), (x2, y2) = start, end
    if abs(y2 - y1) < LANE and abs(x2 - x1) > abs(y2 - y1):
        mid = (x1 + x2) / 2
        return f"M{x1:.0f} {y1:.0f} C{mid:.0f} {y1:.0f} {mid:.0f} {y2:.0f} {x2:.0f} {y2:.0f}"
    mid = (y1 + y2) / 2
    return f"M{x1:.0f} {y1:.0f} C{x1:.0f} {mid:.0f} {x2:.0f} {mid:.0f} {x2:.0f} {y2:.0f}"


def visit(thread: dict, rivers: list[dict], start: tuple, nudge: float) -> list[tuple]:
    """The points a thread runs through, river by river from the top.

    Inside a river it enters at whichever end is nearer and moves along, so it
    never doubles back. `nudge` shifts it a few units sideways, so that two
    threads through the same stone stay apart.
    """
    points = [start]
    for river in rivers:
        stops = sorted((s["x"] + nudge, s["y"]) for s in river["stones"]
                       if thread["id"] in [t["id"] for t in s["threads"]])
        if stops and abs(stops[-1][0] - points[-1][0]) < abs(stops[0][0] - points[-1][0]):
            stops.reverse()
        points += stops
    return points


def place(rivers: list[dict], columns: list[dict]) -> int:
    """Give every river and stone a position. Returns the map's total height."""
    y = TOP
    for i, river in enumerate(rivers):
        # Sort this river's stones into columns: {column number: [stones]}
        by_column = {}
        for stone in river["stones"]:
            by_column.setdefault(stone["column"], []).append(stone)
        lanes = max(len(group) for group in by_column.values())

        height = lanes * LANE
        river["top"] = y                                  # where its title goes
        river["y"] = y + GAP + height / 2                 # its middle line
        river["half"] = height / 2 + 16                   # half its width at the end
        river["phase"] = i * 1.9
        for column, group in by_column.items():
            x = (column + 0.5) / len(columns) * WIDTH
            for k, stone in enumerate(group):
                stone["x"] = x
                # Spread the group evenly around the middle line
                stone["y"] = middle(x, river) + (k - (len(group) - 1) / 2) * LANE
                stone["left"] = round(100 * x / WIDTH, 2)  # percent, for CSS
        river["banks"] = [ribbon(river, 1), ribbon(river, 0.55)]
        y += GAP + height + 30
    return y


def load_web(path: Path, sorting: dict, studies: list[dict]) -> dict:
    """Read web.yml and return everything the templates need.

    sorting is content/problems.yml. studies comes from stories.py.
    """
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    by_slug = {s["slug"]: s for s in studies}
    check(data, sorting["problems"], by_slug)

    ideas = sorting["ideas"]
    # The columns, left to right. is_idea decides what the mist can cover.
    columns = ([{"name": i["name"], "is_idea": True, "means": i["means"]} for i in ideas]
               + [{"name": name, "is_idea": False} for name in sorting["stages"]])

    threads = {t["id"]: {**t, "stones": []} for t in data["technologies"]}
    rivers = {p["id"]: {**p, "stones": []} for p in sorting["problems"]}

    for stone in data["stones"]:
        study = by_slug.get(stone["id"])
        if study:                                # copy what the case study knows
            stone.update(river=study["problem"]["id"], stage=study["stage"],
                         title=study["title"], text=study["summary"])
        stone["study"] = study
        # Stage 1 is the first column after the ideas; stage -1 the very first
        stone["column"] = stone["stage"] - 1 + len(ideas)
        stone["place"] = columns[stone["column"]]
        stone.setdefault("checks", {})
        rivers[stone["river"]]["stones"].append(stone)
        # From here on, hold the technologies themselves instead of their ids
        stone["threads"] = [threads[t] for t in stone["threads"]]
        for thread in stone["threads"]:
            thread["stones"].append(stone)

    height = place(list(rivers.values()), columns)

    # Hang the threads. The buttons at the top are sorted by where their stones
    # sit on average, so that the threads cross as little as possible.
    ordered = sorted(threads.values(),
                     key=lambda t: sum(s["x"] for s in t["stones"]) / len(t["stones"]))
    for i, thread in enumerate(ordered):
        x = (i + 0.5) / len(ordered) * WIDTH
        points = visit(thread, list(rivers.values()), (x, TOP), nudge=(i - (len(ordered) - 1) / 2) * 9)
        # Straight down behind the stage names, then from point to point.
        # zip(points, points[1:]) pairs each point with the next one.
        thread["path"] = f"M{x:.0f} 0 V{TOP} " + " ".join(curve(a, b) for a, b in zip(points, points[1:]))

    # What the search box listens for, written into the page as JSON text. A
    # title counts as one of its words. Checklist questions have no words.
    # Replacing "</" means that no word could ever close the surrounding
    # <script> tag early.
    listen = [
        {"id": item["id"], "title": item["title"], "group": group,
         "words": item["words"] + [item["title"].lower()] if "words" in item else []}
        for group, items in (("problem", sorting["problems"]),
                             ("technology", data["technologies"]),
                             ("check", data["factors"]))
        for item in items
    ]

    return {
        "words": json.dumps(listen, ensure_ascii=False).replace("</", "<\\/"),
        "width": WIDTH, "height": height, "columns": columns,
        "rivers": list(rivers.values()), "threads": ordered,
        "stones": [s for r in rivers.values() for s in r["stones"]],
        "factors": data["factors"], "answers": data["answers"],
    }
