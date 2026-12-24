import argparse
import base64
import hashlib
import json
import pathlib
import re
import urllib.request
from decimal import ROUND_HALF_UP, Decimal

from tools.constellations import CULTURE_SHA256, CULTURE_URL, MAPPING, figures, module
from tools.credits import figure_licence, load
from tools.stars import brightest_first
from tools.stars import load as load_stars
from tools.stars.names import IAU_SHA256, IAU_URL, iau, rows

LAND_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/"
    "ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_110m_land.geojson"
)
LAND_SHA256 = "9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9"
WIDTH = 180
HEIGHT = 90
FINE_WIDTH = 360
FINE_HEIGHT = 180
LIGHTS_GRID = pathlib.Path(__file__).with_name("lights") / "lights.json"
DATA_LINE = re.compile(r"^export const DATA = .*;$", re.MULTILINE)


def fetch(url, sha256):
    with urllib.request.urlopen(url, timeout=60) as response:
        body = response.read()
    digest = hashlib.sha256(body).hexdigest()
    if digest != sha256:
        raise SystemExit(f"{url}: sha256 {digest}, expected {sha256}")
    return body


def rounded(value, step):
    return float(value.quantize(Decimal(step), rounding=ROUND_HALF_UP)) + 0.0


def sexagesimal(degrees, minutes, seconds):
    return Decimal(degrees) + Decimal(minutes) / 60 + Decimal(seconds) / 3600


def point(ra, dec, vmag):
    return [rounded(ra, "0.01") % 360, rounded(dec, "0.01"), rounded(vmag, "0.1")]


def points(stars):
    """
    Args:
        stars: What tools.stars.load returns.

    Returns:
        The rounded [ra, dec, V magnitude] per HR number.
    """
    return {hr: point(star.ra, star.dec, star.vmag) for hr, star in stars.items()}


def rings(geometry):
    polygons = geometry["coordinates"]
    if geometry["type"] == "Polygon":
        polygons = [polygons]
    for polygon in polygons:
        yield from polygon


def land(collection, width, height):
    edges = [
        (x1, y1, x2, y2)
        for feature in collection["features"]
        for ring in rings(feature["geometry"])
        for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1])
    ]
    mask = bytearray(width * height // 8)
    for row in range(height):
        lat = 90 - (row + 0.5) * 180 / height
        crossings = [
            x1 + (lat - y1) * (x2 - x1) / (y2 - y1)
            for x1, y1, x2, y2 in edges
            if (y1 > lat) != (y2 > lat)
        ]
        for column in range(width):
            lon = -180 + (column + 0.5) * 360 / width
            if sum(x > lon for x in crossings) % 2:
                index = row * width + column
                mask[index >> 3] |= 0x80 >> (index & 7)
    return bytes(mask)


def land_module(header, mask):
    cells = base64.b64encode(mask).decode("ascii")
    return f'{header}\nexport const LAND = {{width: {FINE_WIDTH}, height: {FINE_HEIGHT}, depth: 1, cells: "{cells}"}};\n'


def lights_module(header, grid):
    return f'{header}\nexport const LIGHTS = {{width: {grid["width"]}, height: {grid["height"]}, depth: {grid["depth"]}, cells: "{grid["cells"]}"}};\n'


def angle(text, degree_digits):
    digits = text[1:]
    value = sexagesimal(
        digits[:degree_digits],
        digits[degree_digits : degree_digits + 2],
        digits[degree_digits + 2 :] or "0",
    )
    return -value if text[0] == "-" else value


def iso6709(text):
    split = max(text.rfind("+"), text.rfind("-"))
    return angle(text[:split], 2), angle(text[split:], 3)


def zones(zoneinfo):
    places = {}
    for table in ("zone1970.tab", "zone.tab"):
        for line in (zoneinfo / table).read_text(encoding="utf-8").splitlines():
            if line and not line.startswith("#"):
                fields = line.split("\t")
                places.setdefault(fields[2], iso6709(fields[1]))
    names = set(places)
    links = {}
    for line in (zoneinfo / "tzdata.zi").read_text(encoding="utf-8").splitlines():
        fields = line.split()
        if fields[:1] == ["Z"]:
            names.add(fields[1])
        elif fields[:1] == ["L"]:
            links[fields[2]] = fields[1]
            names.add(fields[2])
    table = {}
    for name in sorted(names):
        target, seen = name, set()
        while target not in places and target in links and target not in seen:
            seen.add(target)
            target = links[target]
        if target in places:
            lat, lon = places[target]
            table[name] = [rounded(lat, "0.1"), rounded(lon, "0.1")]
    return table


def main():
    parser = argparse.ArgumentParser(description="Rewrite the DATA line of data.js (stars, land and zones), names.js, constellations.js, land.js and lights.js.")
    parser.add_argument(
        "--zoneinfo",
        type=pathlib.Path,
        default=pathlib.Path("/usr/share/zoneinfo"),
        help="directory holding zone.tab, zone1970.tab and tzdata.zi",
    )
    parser.add_argument("library", type=pathlib.Path, help="directory holding data.js, names.js, constellations.js, land.js and lights.js")
    parser.add_argument("stars", type=pathlib.Path, help="the stars, tools/stars/stars.json")
    args = parser.parse_args()
    shapes = json.loads(fetch(LAND_URL, LAND_SHA256))
    mask = land(shapes, WIDTH, HEIGHT)
    stars = load_stars(args.stars)
    placed = points(stars)
    selected = brightest_first(stars)
    data = {
        "stars": [placed[hr] for hr, _ in selected],
        "land": base64.b64encode(mask).decode("ascii"),
        "zones": zones(args.zoneinfo),
    }
    line = f"export const DATA = {json.dumps(data, separators=(',', ':'))};"
    target = args.library / "data.js"
    source, count = DATA_LINE.subn(lambda _match: line, target.read_text(encoding="utf-8"))
    if count != 1:
        raise SystemExit(f"{target}: {count} DATA lines, expected 1")
    target.write_text(source, encoding="utf-8")
    table = rows(selected, iau(fetch(IAU_URL, IAU_SHA256).decode("utf-8")))
    header = source.split("\n", 1)[0]
    (args.library / "names.js").write_text(f"{header}\nexport const NAMES = {json.dumps(table, ensure_ascii=False, separators=(',', ':'))};\n", encoding="utf-8")
    culture = json.loads(fetch(CULTURE_URL, CULTURE_SHA256))
    lines = module(figures(culture, json.loads(MAPPING.read_text(encoding="utf-8")), placed), figure_licence(load()))
    (args.library / "constellations.js").write_text(f"{header}\n{lines}", encoding="utf-8")
    fine = land(shapes, FINE_WIDTH, FINE_HEIGHT)
    (args.library / "land.js").write_text(land_module(header, fine), encoding="utf-8")
    grid = json.loads(LIGHTS_GRID.read_text(encoding="utf-8"))
    (args.library / "lights.js").write_text(lights_module(header, grid), encoding="utf-8")
    fraction = int.from_bytes(mask).bit_count() / (WIDTH * HEIGHT)
    fine_fraction = int.from_bytes(fine).bit_count() / (FINE_WIDTH * FINE_HEIGHT)
    named = sum(1 for row in table if row[0])
    print(
        f"{target}: {len(data['stars'])} stars, land fraction {fraction:.4f}, "
        f"{len(data['zones'])} zones, DATA line {len(line)} bytes; names.js: {named} IAU names; "
        f"constellations.js: {len(culture['constellations'])} figures, {len(lines)} bytes; "
        f"land.js: land fraction {fine_fraction:.4f}; lights.js: {grid['width']} x {grid['height']} cells from {grid['sha256']}"
    )


if __name__ == "__main__":
    main()
