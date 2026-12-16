import argparse
import base64
import io
import json
import math
import pathlib

from PIL import Image

from tools.data import FINE_HEIGHT, FINE_WIDTH, fetch

LIGHTS_URL = (
    "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/"
    "144000/144897/BlackMarble_2016_01deg_gray.jpg"
)
LIGHTS_SHA256 = "4d2158f59123dadf0696a1cf8909c45018a1de8d0daab40da04122a5aa7f27c6"
CELL = 10
DEPTH = 2
TOP = (1 << DEPTH) - 1


def levels(pixels):
    """
    Args:
        pixels: The 8-bit grey map, FINE_WIDTH * CELL by FINE_HEIGHT * CELL bytes, row 0 at 90° N, column 0 at 180° W.

    Returns:
        The level min(3, floor(4 * sqrt(m / 255))) of every 1° cell, row by row, where m is the mean of its CELL x CELL
        pixels.
    """
    span = FINE_WIDTH * CELL
    cells = []
    for row in range(FINE_HEIGHT):
        sums = [0] * FINE_WIDTH
        for line in range(row * CELL, (row + 1) * CELL):
            for column in range(FINE_WIDTH):
                start = line * span + column * CELL
                sums[column] += sum(pixels[start : start + CELL])
        cells.extend(min(TOP, math.isqrt(16 * total // (255 * CELL * CELL))) for total in sums)
    return cells


def pack(cells):
    packed = bytearray(len(cells) * DEPTH // 8)
    for index, level in enumerate(cells):
        bit = index * DEPTH
        packed[bit >> 3] |= level << (8 - DEPTH - (bit & 7))
    return bytes(packed)


def main():
    parser = argparse.ArgumentParser(description="Write the 360 x 180 city lights grid of NASA's Black Marble 2016 to a JSON file.")
    parser.add_argument("target", type=pathlib.Path, help="the grid file, tools/lights/lights.json")
    args = parser.parse_args()
    image = Image.open(io.BytesIO(fetch(LIGHTS_URL, LIGHTS_SHA256)))
    if image.size != (FINE_WIDTH * CELL, FINE_HEIGHT * CELL):
        raise SystemExit(f"{LIGHTS_URL}: {image.size[0]} x {image.size[1]} pixels, expected {FINE_WIDTH * CELL} x {FINE_HEIGHT * CELL}")
    cells = levels(image.convert("L").tobytes())
    grid = {
        "source": LIGHTS_URL,
        "sha256": LIGHTS_SHA256,
        "width": FINE_WIDTH,
        "height": FINE_HEIGHT,
        "depth": DEPTH,
        "cells": base64.b64encode(pack(cells)).decode("ascii"),
    }
    args.target.write_text(f"{json.dumps(grid, indent=2)}\n", encoding="utf-8")
    counts = [cells.count(level) for level in range(TOP + 1)]
    print(f"{args.target}: cells per level 0 to {TOP}: {counts}")


if __name__ == "__main__":
    main()
