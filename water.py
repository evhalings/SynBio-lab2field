"""Water shapes for the pages: wavy edges.

build.py calls this and hands the result to the templates, which print it as
SVG. All the movement is added later by CSS (style.css, section 12).
"""
import math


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
