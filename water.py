"""Water shapes for the pages: wavy edges and bubbles.

build.py calls these once and hands the results to the templates, which print
them as SVG. All the movement is added later by CSS (style.css, section 12).
"""
import math
import random


def wave(crests: int, height: float, phase: float) -> str:
    """One wavy edge, as an SVG path, filled from the wave down to the bottom.

    The visible drawing is 2000 wide and 100 tall. The path is 200 wider, so
    that it can slide sideways without showing its end. `crests` is how many full waves fit
    across it, `height` how tall they are, and `phase` slides them sideways.
    """
    points = []
    for x in range(0, 2201, 25):
        angle = x / 2000 * crests * 2 * math.pi + phase
        # A big slow wave plus a small quick one looks like water. One sine
        # wave alone looks like a graph.
        y = 50 - height * (0.75 * math.sin(angle) + 0.25 * math.sin(2 * angle + 1))
        points.append(f"{x} {y:.1f}")
    # M = start here, L = draw lines through these points, V = straight down,
    # H = straight across, Z = close the shape
    return f"M{points[0]} L{' '.join(points[1:])} V101 H0 Z"


def bubbles(count: int, seed: int) -> list[dict]:
    """Random bubbles: position in % of the section, size in pixels.

    The same seed always gives the same bubbles, so a rebuild changes nothing.
    """
    rng = random.Random(seed)
    result = []
    for i in range(count):
        # Splitting the width into equal slots, one bubble in each, keeps them
        # from clumping together the way purely random positions do.
        slot = 100 / count
        result.append({
            "x": round(slot * (i + rng.uniform(0.15, 0.85)), 1),
            "y": round(rng.uniform(8, 92), 1),
            "size": round(rng.choice([10, 14, 18, 26, 38]) * rng.uniform(0.85, 1.15)),
            "rise": round(rng.uniform(80, 320)),     # how far it floats up, in pixels
        })
    return result
