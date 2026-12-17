import argparse
import json
import pathlib
from collections import defaultdict
from decimal import Decimal

from tools.constellations import CULTURE_SHA256, CULTURE_URL, MAPPING, numbers
from tools.data import STARS_SHA256, STARS_URL, fetch, point, points
from tools.wikidata import bindings

QUERY = pathlib.Path(__file__).parent.parent / "queries" / "hip.rq"
V_BAND = "http://www.wikidata.org/entity/Q4892529"


def brightest(codes, catalogue):
    """
    Args:
        codes: Catalogue codes such as "HR 2061".
        catalogue: The rounded [ra, dec, V magnitude] of the Yale catalogue per HR number.

    Returns:
        The HR number of the brightest of them in the catalogue, the lower one
        on a tie, or None when the catalogue holds none of them.
    """
    found = [int(code.removeprefix("HR ")) for code in codes if code.removeprefix("HR ") in catalogue]
    return min(found, key=lambda hr: (catalogue[str(hr)][2], hr), default=None)


def magnitude(rows):
    """
    Args:
        rows: The result rows of one star.

    Returns:
        Its V magnitude: the value with the V band filter, else the one without
        a filter, else None.
    """
    for wanted in (V_BAND, None):
        values = sorted(Decimal(row["mag"]["value"]) for row in rows if "mag" in row and row.get("filter", {}).get("value") == wanted)
        if values:
            return values[0]
    return None


def resolve(rows, catalogue):
    """
    Args:
        rows: The result rows of one HIP number.
        catalogue: The rounded [ra, dec, V magnitude] of the Yale catalogue per HR number.

    Returns:
        ("hr", HR number) from the star's own HR code, else from the HR codes of
        its components or of the system it belongs to; else ("position",
        [ra, dec, V magnitude]) from Wikidata; else None.
    """
    for field in ("hr", "related"):
        hr = brightest({row[field]["value"] for row in rows if field in row}, catalogue)
        if hr is not None:
            return "hr", hr
    located = [row for row in rows if "ra" in row and "dec" in row]
    vmag = magnitude(rows)
    if not located or vmag is None:
        return None
    return "position", point(Decimal(located[0]["ra"]["value"]), Decimal(located[0]["dec"]["value"]), vmag)


def main():
    parser = argparse.ArgumentParser(description="Write the HR number, else the Wikidata position, of every HIP number the western_SnT figures use.")
    parser.add_argument("target", type=pathlib.Path, help=f"JSON file to write, tools/hip/{MAPPING.name}")
    args = parser.parse_args()
    hips = numbers(json.loads(fetch(CULTURE_URL, CULTURE_SHA256)))
    catalogue = points(json.loads(fetch(STARS_URL, STARS_SHA256)))
    rows = defaultdict(list)
    for row in bindings(QUERY, [f"HIP {hip}" for hip in hips]):
        rows[int(row["code"]["value"].removeprefix("HIP "))].append(row)
    mapping = {"hr": {}, "position": {}}
    missing = []
    for hip in hips:
        found = resolve(rows[hip], catalogue)
        if found is None:
            missing.append(hip)
        else:
            mapping[found[0]][str(hip)] = found[1]
    if missing:
        raise SystemExit(f"HIP numbers with neither an HR number nor a Wikidata position and magnitude: {missing}")
    args.target.write_text(json.dumps(mapping, indent=1) + "\n", encoding="utf-8")
    own = sum(1 for hip in hips if any("hr" in row for row in rows[hip]))
    print(
        f"{args.target}: {len(hips)} HIP numbers, {own} with an own HR code, "
        f"{len(mapping['hr']) - own} through a component or system, {len(mapping['position'])} Wikidata positions"
    )


if __name__ == "__main__":
    main()
