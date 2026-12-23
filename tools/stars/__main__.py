import argparse
import json
import pathlib
from collections import defaultdict
from decimal import Decimal

from tools.stars import CATALOGUE, EXCEPTIONS, MAGNITUDE_LIMIT
from tools.wikidata import bindings, entity

QUERIES = pathlib.Path(__file__).parent.parent / "queries"
LAST_HR = 9110
BLOCK = 1000
BAYER = "Q105616"
ARCSECONDS = {"Q829073": Decimal(1), "Q21500224": Decimal("0.001")}
SUPERSCRIPT = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")


def number(code):
    return int(code.removeprefix("HR "))


def brightest(rows):
    """
    Args:
        rows: The result rows of bright.rq.

    Returns:
        Per HR number the V magnitude and the item of its brightest entry, since
        the eye sees the light of a close pair as one star; the lower item id on a tie.
    """
    best = {}
    for row in rows:
        hr = number(row["code"])
        entry = (Decimal(row["mag"]), int(entity(row["star"])[1:]))
        if hr not in best or entry < best[hr]:
            best[hr] = entry
    return {hr: (mag, f"Q{item}") for hr, (mag, item) in best.items()}


def selection(rows, exceptions):
    """
    Args:
        rows: The result rows of bright.rq.
        exceptions: The content of exceptions.json: "left_out" and "measured" per HR number.

    Returns:
        Per HR number the V magnitude and the item, None where Wikidata has none down to the limit.
    """
    chosen = brightest(rows)
    for hr in exceptions["left_out"]:
        chosen.pop(int(hr), None)
    for hr, entry in exceptions["measured"].items():
        chosen[int(hr)] = (Decimal(entry["vmag"]), chosen[int(hr)][1] if int(hr) in chosen else None)
    return {hr: entry for hr, entry in chosen.items() if entry[0] <= MAGNITUDE_LIMIT}


def designation(names, con):
    """
    Args:
        names: (rank, (catalogue, name)) pairs; a lower rank goes first.
        con: The constellation abbreviation or "".

    Returns:
        The Bayer designation, else the Flamsteed number, else None; a name of
        the star's own constellation goes before one of another constellation.
    """
    if not names:
        return None
    _, flamsteed, _, name = min((not name.endswith(f" {con}"), catalogue != BAYER, rank, name) for rank, (catalogue, name) in names)
    letter, _, rest = name.partition(" ")
    return f"{letter if flamsteed else letter.translate(SUPERSCRIPT)} {rest}"


def single(rows, field):
    values = sorted({row[field] for row in rows if field in row})
    return values[0] if values else None


def names(entries, item):
    """
    Args:
        entries: The result rows of stars.rq per item of one HR number.
        item: The item of the star itself.

    Returns:
        (rank, (catalogue, name)) pairs: the star's own names, then those of the
        other items, then those of the systems they belong to.
    """
    found = [(other, row) for other, rows in entries.items() for row in rows]
    own = [(int(other != item), (entity(row["catalogue"]), row["name"])) for other, row in found if "name" in row]
    return own + [(2, (entity(row["systemCatalogue"]), row["systemName"])) for _, row in found if "systemName" in row]


def article(entries):
    """
    Args:
        entries: The result rows of stars.rq per item of one HR number.

    Returns:
        The item with the most Wikipedia articles among the star's items and the
        systems they belong to, the lower item id on a tie.
    """
    known = [row for rows in entries.values() for row in rows]
    found = {(-int(row["links"]), int(entity(row["star"])[1:])) for row in known}
    found |= {(-int(row["systemLinks"]), int(entity(row["system"])[1:])) for row in known if "system" in row}
    return f"Q{min(found)[1]}"


def parallax(rows):
    """
    Args:
        rows: The result rows of stars.rq for the star's own item.

    Returns:
        The parallax in arcseconds or None: the one of the new Hipparcos
        reduction for the star or its system, else that of its system, else its
        own. Gaia, which Wikidata often ranks first, is dazzled by bright stars.
    """
    for field in ("hipparcos", "systemParallax", "parallax"):
        found = [Decimal(row[field]) * ARCSECONDS[entity(row["unit"])] for row in rows if field in row]
        if found:
            return min(found)
    return None


def corrected(table, hr, value):
    return table[str(hr)] if str(hr) in table else value


def star(hr, vmag, item, entries, exceptions):
    """
    Args:
        hr: The HR number.
        vmag: Its V magnitude.
        item: The item of the star itself.
        entries: The result rows of stars.rq per item of this HR number.
        exceptions: The content of exceptions.json; "named" and "typed" are
            read here, the designation and the spectral type per HR number.

    Returns:
        The row of stars.json, in the order of tools.stars.Star.
    """
    rows = entries[item]
    place = min(((Decimal(row["ra"]), Decimal(row["dec"])) for row in rows if "ra" in row), default=None)
    if place is None:
        raise SystemExit(f"HR {hr}: no position in Wikidata")
    con = single(rows, "con")
    label = corrected(exceptions["named"], hr, designation(names(entries, item), con))
    if label is None:
        label = f"HR {hr}"
    elif con is None:
        con = label.split(" ")[1]
    kind = corrected(exceptions["typed"], hr, single(rows, "type"))
    return [round(place[0], 5), round(place[1], 5), vmag, kind if kind else "", parallax(rows), label, con if con else "", article(entries)]


def lines(stars):
    return "{\n" + ",\n".join(f' "{hr}": {json.dumps(stars[hr], ensure_ascii=False, default=float)}' for hr in sorted(stars)) + "\n}\n"


def main():
    parser = argparse.ArgumentParser(description="Write every star down to magnitude 4.5 that Wikidata knows by an HR number.")
    parser.add_argument("target", type=pathlib.Path, help=f"JSON file to write, tools/stars/{CATALOGUE.name}")
    args = parser.parse_args()
    exceptions = json.loads(EXCEPTIONS.read_text(encoding="utf-8"))
    chosen = selection(bindings(QUERIES / "bright.rq", [f"HR {hr}" for hr in range(1, LAST_HR + 1)], BLOCK), exceptions)
    found = defaultdict(lambda: defaultdict(list))
    for row in bindings(QUERIES / "stars.rq", [f"HR {hr}" for hr in sorted(chosen)], BLOCK // 8):
        found[number(row["code"])][entity(row["star"])].append(row)
    stars = {}
    for hr, (vmag, item) in chosen.items():
        own = item if item else min(found[hr], key=lambda name: int(name[1:]), default=None)
        stars[hr] = star(hr, vmag, own, found[hr], exceptions)
    args.target.write_text(lines(stars), encoding="utf-8")
    measured = sum(1 for hr in exceptions["measured"] if int(hr) in chosen)
    print(f"{args.target}: {len(stars)} stars, {measured} of them with the magnitude of {EXCEPTIONS.name}, {len(exceptions['left_out'])} entries left out")


if __name__ == "__main__":
    main()
