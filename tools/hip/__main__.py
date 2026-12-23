import argparse
import json
import pathlib
from collections import defaultdict
from decimal import Decimal

from tools.constellations import CULTURE_SHA256, CULTURE_URL, MAPPING, numbers
from tools.data import fetch, point, points
from tools.stars import CATALOGUE, EXCEPTIONS, load
from tools.wikidata import bindings

QUERY = pathlib.Path(__file__).parent.parent / "queries" / "hip.rq"
V_BAND = "http://www.wikidata.org/entity/Q4892529"
BLOCK = 150


def brightest(codes, catalogue):
    """
    Args:
        codes: Catalogue codes such as "HR 2061".
        catalogue: The rounded [ra, dec, V magnitude] of tools/stars per HR number.

    Returns:
        The HR number of the brightest of them in the catalogue, the lower one
        on a tie, or None when the catalogue holds none of them.
    """
    found = [hr for hr in (int(code.removeprefix("HR ")) for code in codes) if hr in catalogue]
    return min(found, key=lambda hr: (catalogue[hr][2], hr), default=None)


def magnitude(rows):
    """
    Args:
        rows: The result rows of one star.

    Returns:
        Its V magnitude: the value with the V band filter, else the one without
        a filter, else None.
    """
    for wanted in (V_BAND, None):
        values = sorted(Decimal(row["mag"]) for row in rows if "mag" in row and row.get("filter") == wanted)
        if values:
            return values[0]
    return None


def resolve(rows, catalogue, measured):
    """
    Args:
        rows: The result rows of one HIP number.
        catalogue: The rounded [ra, dec, V magnitude] of tools/stars per HR number.
        measured: The V magnitude of exceptions.json for this HIP number, or None.

    Returns:
        ("hr", HR number) from the star's own HR code, else from the HR codes of
        its components or of the system it belongs to; else ("position",
        [ra, dec, V magnitude]) from Wikidata; else None.
    """
    for field in ("hr", "related"):
        hr = brightest({row[field] for row in rows if field in row}, catalogue)
        if hr is not None:
            return "hr", hr
    located = [row for row in rows if "ra" in row]
    vmag = measured if measured else magnitude(rows)
    if not located or vmag is None:
        return None
    return "position", point(Decimal(located[0]["ra"]), Decimal(located[0]["dec"]), vmag)


def main():
    parser = argparse.ArgumentParser(description="Write the HR number, else the Wikidata position, of every HIP number the western_SnT figures use.")
    parser.add_argument("target", type=pathlib.Path, help=f"JSON file to write, tools/hip/{MAPPING.name}")
    args = parser.parse_args()
    hips = numbers(json.loads(fetch(CULTURE_URL, CULTURE_SHA256)))
    catalogue = points(load(CATALOGUE))
    exceptions = json.loads(EXCEPTIONS.read_text(encoding="utf-8"))["measured"]
    measured = {entry["hip"]: Decimal(entry["vmag"]) for entry in exceptions.values()}
    rows = defaultdict(list)
    for row in bindings(QUERY, [f"HIP {hip}" for hip in hips], BLOCK):
        rows[int(row["code"].removeprefix("HIP "))].append(row)
    mapping = {"hr": {}, "position": {}}
    missing = []
    for hip in hips:
        found = resolve(rows[hip], catalogue, measured.get(hip))
        if found is None:
            missing.append(hip)
        else:
            mapping[found[0]][str(hip)] = found[1]
    if missing:
        raise SystemExit(f"HIP numbers with neither an HR number nor a Wikidata position and magnitude: {missing}")
    args.target.write_text(json.dumps(mapping, indent=1) + "\n", encoding="utf-8")
    print(f"{args.target}: {len(hips)} HIP numbers, {len(mapping['hr'])} of them stars cosmos draws, {len(mapping['position'])} Wikidata positions")


if __name__ == "__main__":
    main()
