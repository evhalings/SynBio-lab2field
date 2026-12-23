"""Water shapes for the pages: wavy edges and droplets.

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


def droplets(count: int, seed: int, start: int = 0) -> list[dict]:
    """Random drops of water: position in % of the section, size in pixels.

    The same seed always gives the same drops, so a rebuild changes nothing.
    `start` keeps the left part clear: 50 means only the right half gets drops.
    """
    rng = random.Random(seed)
    result = []
    for i in range(count):
        # Splitting the width into equal slots, one drop in each, keeps them
        # from clumping together the way purely random positions do.
        slot = (100 - start) / count
        size = rng.choice([9, 12, 16, 22, 30]) * rng.uniform(0.85, 1.15)
        result.append({
            "x": round(start + slot * (i + rng.uniform(0.15, 0.85)), 1),
            "y": round(rng.uniform(8, 92), 1),
            "size": round(size),
            # How far it falls, in pixels. Big drops fall faster, like real rain.
            "fall": round(60 + size * rng.uniform(5, 9)),
        })
    return result
