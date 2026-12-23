"""Turn content/web.yml into a drawing: decide where every circle and line goes.

build.py calls load_web(). All the geometry happens here, in Python, when the
site is built. The browser receives finished coordinates, so the web is visible
even with JavaScript off; static/js/web.js only handles clicks.

THE IDEA (a "force-directed layout"): pretend the drawing is a physical object.
  - each kind of circle is tied to its own band (labs at one edge, needs at
    the other), so the web always reads from lab to field
  - each link is a rubber band pulling its two ends level with each other
  - circles push each other away
  - circle + label boxes are not allowed to overlap
Let it wobble for a couple of hundred small steps and it settles.

Where it settles depends on the random starting positions, so we try many
starts, score each result for tangles, and keep the tidiest one.
"""
import json
import random
import textwrap
from pathlib import Path

import yaml

# Two drawings of the same data, because a wide web is unreadable on a phone.
# `flow` is the direction from lab to field. CSS shows whichever one fits.
LAYOUTS = [
    {"name": "wide", "width": 940, "height": 700, "flow": "x"},
    {"name": "tall", "width": 390, "height": 980, "flow": "y"},
]

TRIES = 60           # how many random starts to compare
STEPS = 160          # how many small moves before we call it settled
WRAP = 15            # wrap labels after about this many characters
CHAR_W = 7.6         # rough width of one label letter, in drawing units
LINE_H = 16          # height of one line of label text
GAP = 9              # smallest space allowed between two boxes
EDGE = 8             # smallest space between a box and the drawing's border


def check(data: dict) -> None:
    """Stop the build with a readable message if web.yml contradicts itself."""
    ids = [n["id"] for n in data["nodes"]]
    repeated = {i for i in ids if ids.count(i) > 1}
    if repeated:
        raise ValueError(f"web.yml: these node ids are used twice: {repeated}")
    for n in data["nodes"]:
        if n["kind"] not in data["kinds"]:
            raise ValueError(f"web.yml: node '{n['id']}' has unknown kind '{n['kind']}'")
    for a, b, _note in data["links"] + data["gaps"]:
        for end in (a, b):
            if end not in ids:
                raise ValueError(f"web.yml: link [{a}, {b}] uses unknown id '{end}'")


def place(data: dict, layout: dict, seed: int) -> dict:
    """Run the pretend physics once. Returns {node id: (x, y)}."""
    W, H = layout["width"], layout["height"]
    sideways = layout["flow"] == "x"

    # The same seed always gives the same "random" numbers, so the web does not
    # rearrange itself each time you rebuild.
    rng = random.Random(seed)

    # `body` holds what the physics needs to know about each circle.
    body = {}
    for n in data["nodes"]:
        kind = data["kinds"][n["kind"]]
        # Nudge each circle off its band a little, or the bands look like columns
        at = kind["at"] + rng.uniform(-0.05, 0.05)
        half_w = max(kind["radius"], max(map(len, n["lines"])) * CHAR_W / 2)
        body[n["id"]] = {
            "x": at * W if sideways else rng.uniform(0.2, 0.8) * W,
            "y": rng.uniform(0.2, 0.8) * H if sideways else at * H,
            "at": at,
            "half_w": half_w,                    # box: half its width...
            "up": kind["radius"],                # ...its reach above the center
            "down": kind["radius"] + 6 + len(n["lines"]) * LINE_H,   # ...and below
        }
    bodies = list(body.values())
    pairs = [(p, q) for i, p in enumerate(bodies) for q in bodies[i + 1:]]

    def separate() -> None:
        """Push overlapping boxes apart, then keep everything on the canvas."""
        for p, q in pairs:
            # How deeply the boxes overlap in each direction (<= 0 means clear)
            over_x = p["half_w"] + q["half_w"] + GAP - abs(p["x"] - q["x"])
            if p["y"] < q["y"]:
                over_y = p["down"] + q["up"] + GAP - (q["y"] - p["y"])
            else:
                over_y = q["down"] + p["up"] + GAP - (p["y"] - q["y"])
            if over_x > 0 and over_y > 0:
                # Separate along the shorter way out, each moving half
                axis, amount = ("x", over_x) if over_x < over_y else ("y", over_y)
                sign = 1 if p[axis] >= q[axis] else -1
                p[axis] += sign * amount / 2
                q[axis] -= sign * amount / 2
        for p in bodies:
            p["x"] = min(max(p["x"], p["half_w"] + EDGE), W - p["half_w"] - EDGE)
            p["y"] = min(max(p["y"], p["up"] + EDGE), H - p["down"] - EDGE)

    for step in range(STEPS):
        heat = 1 - step / STEPS          # big moves first, tiny ones at the end
        push = {id(p): [0.0, 0.0] for p in bodies}

        # 1. The tie to its own band, plus a faint pull toward the middle
        for p in bodies:
            goal_x = p["at"] * W if sideways else W / 2
            goal_y = H / 2 if sideways else p["at"] * H
            push[id(p)][0] += (goal_x - p["x"]) * (0.12 if sideways else 0.012)
            push[id(p)][1] += (goal_y - p["y"]) * (0.012 if sideways else 0.12)

        # 2. Links are rubber bands, pulling across the flow only
        axis = "y" if sideways else "x"
        for a, b, _note in data["links"] + data["gaps"]:
            pull = (body[b][axis] - body[a][axis]) * 0.12
            push[id(body[a])][1 if sideways else 0] += pull
            push[id(body[b])][1 if sideways else 0] -= pull

        # 3. Every pair repels, more strongly the closer they are
        for p, q in pairs:
            dx, dy = p["x"] - q["x"], p["y"] - q["y"]
            dist2 = max(dx * dx + dy * dy, 100)
            force = 900 / dist2
            for body_, sign in ((p, 1), (q, -1)):
                push[id(body_)][0] += sign * dx * force * 0.12
                push[id(body_)][1] += sign * dy * force * 0.12

        for p in bodies:
            p["x"] += push[id(p)][0] * heat
            p["y"] += push[id(p)][1] * heat
        # Early on, circles may slide through each other to find their place
        if step > STEPS * 0.4:
            separate()

    for _ in range(60):                  # a last tidy-up with the forces off
        separate()

    # Spread the result across the full canvas. Stretching only ever adds
    # space between boxes, so it cannot create a new overlap.
    axis, size, before, after = (
        ("y", H, "up", "down") if sideways else ("x", W, "half_w", "half_w"))
    low = min(p[axis] - p[before] for p in bodies)
    high = max(p[axis] + p[after] for p in bodies)
    first, last = min(bodies, key=lambda p: p[axis]), max(bodies, key=lambda p: p[axis])
    span = last[axis] - first[axis]
    stretch = max(1, (span + (size - 2 * EDGE) - (high - low)) / span)
    start = first[axis]
    offset = start - low + EDGE          # where the first circle should end up
    for p in bodies:
        p[axis] = offset + (p[axis] - start) * stretch

    return {key: (round(p["x"], 1), round(p["y"], 1)) for key, p in body.items()}


def curve(start: tuple, end: tuple, flow: str) -> str:
    """SVG path for one line: an S-curve that leaves and arrives along the flow.

    "M x y" moves the pen; "C ..." draws a curve using two control points.
    """
    (x1, y1), (x2, y2) = start, end
    if flow == "x":
        mid = (x1 + x2) / 2
        return f"M{x1} {y1} C{mid:.1f} {y1} {mid:.1f} {y2} {x2} {y2}"
    mid = (y1 + y2) / 2
    return f"M{x1} {y1} C{x1} {mid:.1f} {x2} {mid:.1f} {x2} {y2}"


def tangles(data: dict, layout: dict, spots: dict) -> float:
    """Score a layout: lower is tidier.

    Counts lines that cross each other and lines that run through a circle
    or label they do not belong to, plus a little for total length.
    """
    # Approximate each curve by 25 points along it. `ease` is close to the
    # S-shape that curve() draws below.
    lines = []
    for a, b, _note in data["links"] + data["gaps"]:
        (x1, y1), (x2, y2) = spots[a], spots[b]
        points = []
        for i in range(25):
            t = i / 24
            ease = t * t * (3 - 2 * t)
            tx, ty = (t, ease) if layout["flow"] == "x" else (ease, t)
            points.append((x1 + (x2 - x1) * tx, y1 + (y2 - y1) * ty))
        lines.append((a, b, points))

    cross = 1 if layout["flow"] == "x" else 0      # the direction across the flow
    score = 0.0
    for i, (a, b, line) in enumerate(lines):
        score += abs(line[0][cross] - line[-1][cross]) / 150
        for node in data["nodes"]:
            if node["id"] in (a, b):
                continue
            nx, ny = spots[node["id"]]
            clear = node["radius"] + 5
            if any((x - nx) ** 2 + (y - ny) ** 2 < clear ** 2 for x, y in line):
                score += 4
            # Running through a label is untidy too, but less confusing
            half_w = max(map(len, node["lines"])) * CHAR_W / 2
            top, bottom = ny + node["radius"], ny + node["radius"] + 6 + len(node["lines"]) * LINE_H
            if any(abs(x - nx) < half_w and top < y < bottom for x, y in line):
                score += 1.5
        for c, d, other in lines[i + 1:]:
            if {a, b} & {c, d}:
                continue                           # lines sharing an end may touch
            if any(segments_cross(line[k], line[k + 2], other[m], other[m + 2])
                   for k in range(0, 24, 2) for m in range(0, 24, 2)):
                score += 3
    return score


def segments_cross(p, q, r, s) -> bool:
    """True if the straight piece p-q crosses the straight piece r-s."""
    def side(a, b, c):
        # Positive if c is on one side of the line a-b, negative on the other
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    return side(p, q, r) * side(p, q, s) < 0 and side(r, s, p) * side(r, s, q) < 0


def load_web(path: Path) -> dict:
    """Read web.yml and return everything the templates and web.js need."""
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    check(data)

    for n in data["nodes"]:
        n["radius"] = data["kinds"][n["kind"]]["radius"]
        n["kind_label"] = data["kinds"][n["kind"]]["one"]
        n["lines"] = textwrap.wrap(n["label"], WRAP)     # label split into lines
    labels = {n["id"]: n["label"] for n in data["nodes"]}

    # One list of lines, each remembering whether it is a gap
    links = [
        {"a": a, "b": b, "note": note, "gap": is_gap,
         "a_label": labels[a], "b_label": labels[b]}
        for group, is_gap in ((data["links"], False), (data["gaps"], True))
        for a, b, note in group
    ]

    drawings = []
    for layout in LAYOUTS:
        attempts = [place(data, layout, seed) for seed in range(TRIES)]
        spots = min(attempts, key=lambda spots: tangles(data, layout, spots))
        drawings.append({
            **layout,                    # copy name, width, height, flow
            "spots": spots,
            "paths": [curve(spots[l["a"]], spots[l["b"]], layout["flow"]) for l in links],
        })

    # The part web.js needs, written into the page as JSON text. Replacing "</"
    # means no label could ever close the surrounding <script> tag early.
    for_browser = {
        "nodes": {n["id"]: {k: n.get(k) for k in ("kind", "kind_label", "label", "text", "slug", "radius")}
                  for n in data["nodes"]},
        "links": links,
        "drawings": {d["name"]: {k: d[k] for k in ("width", "height", "flow", "spots")}
                     for d in drawings},
    }
    return {
        "kinds": data["kinds"], "nodes": data["nodes"], "links": links,
        "drawings": drawings,
        "json": json.dumps(for_browser, ensure_ascii=False).replace("</", "<\\/"),
    }
