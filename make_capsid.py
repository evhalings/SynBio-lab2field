"""Draw the virus icon: static/img/icon-virus.svg.

Many viruses pack their genes inside a protein shell called a capsid, and many
capsids have the symmetry of an icosahedron: a solid with 20 triangular faces
and 12 corners. So this file builds a real icosahedron in 3D, turns one face
toward us, and flattens it onto the page. The short stalks with round tips are
modeled on adenovirus, which has one at each corner. It stands for viruses in
general and is not a portrait of Zika, whose surface is smoother.

Run:  python make_capsid.py     then  python recolor_icons.py
"""
import math
from itertools import combinations, product
from pathlib import Path

INK = "#0E3B45"     # the dark color of the other icons
SIZE = 130          # width and height of the drawing
RADIUS = 41         # from the center of the capsid to a corner
STALK = 1.36        # how far the stalks reach: 1 would end at the corner itself

# ---- 1. The 12 corners ----------------------------------------------------
# They sit at (0, +-1, +-g) and the same with the coordinates rotated, where g
# is the golden ratio. (A well known fact about the icosahedron.)
g = (1 + math.sqrt(5)) / 2
corners = []
for a, b in product((-1, 1), (-g, g)):
    corners += [(0, a, b), (a, b, 0), (b, 0, a)]

# ---- 2. The faces -----------------------------------------------------------
# Neighboring corners are exactly 2 apart, so a face is any three corners that
# are all 2 apart from each other. That finds all 20.
faces = [trio for trio in combinations(corners, 3)
         if all(math.isclose(math.dist(p, q), 2) for p, q in combinations(trio, 2))]
assert len(corners) == 12 and len(faces) == 20


# ---- 3. Turn it so that one face looks straight at us -----------------------
def dot(p, q):
    return sum(a * b for a, b in zip(p, q))


def cross(p, q):
    """A direction at right angles to both p and q."""
    return (p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0])


def unit(p):
    """The same direction, with length 1."""
    length = math.sqrt(dot(p, p))
    return tuple(a / length for a in p)


front = faces[0]
middle = [sum(axis) / 3 for axis in zip(*front)]           # the face's center
toward_us = unit(middle)
up = unit([a - b for a, b in zip(front[0], middle)])       # one corner points up
right = cross(up, toward_us)


def flatten(p, stretch=1.0):
    """3D point -> (x, y) on the page. SVG's y axis points down, hence the minus."""
    scale = RADIUS / math.sqrt(1 + g * g) * stretch
    return SIZE / 2 + dot(p, right) * scale, SIZE / 2 - dot(p, up) * scale


# ---- 4. Draw ----------------------------------------------------------------
shapes = []
# Stalks go first, so the shell covers where they start. The six corners around
# the outline are the ones furthest from the center of the picture.
outline = sorted(corners, key=lambda p: -math.hypot(dot(p, right), dot(p, up)))[:6]
for p in outline:
    x1, y1 = flatten(p, 0.9)
    x2, y2 = flatten(p, STALK)
    shapes.append(f'<path d="M{x1:.1f} {y1:.1f}L{x2:.1f} {y2:.1f}"/>')
    shapes.append(f'<circle cx="{x2:.1f}" cy="{y2:.1f}" r="4" fill="{INK}"/>')
# A face looks toward us if its center does. The one in front is filled in.
for face in faces:
    if dot([sum(axis) for axis in zip(*face)], toward_us) > 0:
        points = " ".join(f"{x:.1f},{y:.1f}" for x, y in map(flatten, face))
        shapes.append(f'<polygon points="{points}" fill="{INK if face == front else "#FFFFFF"}"/>')

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}">\n'
       f'<g stroke="{INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">\n'
       + "\n".join(shapes) + "\n</g>\n</svg>\n")
out = Path(__file__).parent / "static" / "img" / "icon-virus.svg"
out.write_text(svg, encoding="utf-8")
print(f"wrote {out.name}: {len(faces)} faces, {len(shapes)} shapes")
