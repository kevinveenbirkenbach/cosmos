import argparse
import json
import pathlib

CULTURE_URL = (
    "https://raw.githubusercontent.com/Stellarium/stellarium-skycultures/"
    "2d80ce70984c14bba7da2d31a0f9b27e292861c9/western_SnT/index.json"
)
CULTURE_SHA256 = "7c61c6f88f50b84e43e276c3f9f67422faec63f4a13ca8e60c22bfc3da064340"
LICENCE = [
    [
        "Constellation figures adapted from Stellarium western_SnT (Krizak, Piskor; Stellarium Team)",
        "https://github.com/Stellarium/stellarium-skycultures/tree/2d80ce70984c14bba7da2d31a0f9b27e292861c9/western_SnT",
    ],
    ["CC BY-SA 2.0", "https://creativecommons.org/licenses/by-sa/2.0/"],
]
MAPPING = pathlib.Path(__file__).with_name("hip.json")
ZODIAC = {"Ari", "Tau", "Gem", "Cnc", "Leo", "Vir", "Lib", "Sco", "Sgr", "Cap", "Aqr", "Psc"}


def polylines(constellation):
    """
    Args:
        constellation: One entry of the sky culture's constellations list.

    Returns:
        Its lines as lists of HIP numbers, without the "thin" and "bold" style marks.
    """
    return [[star for star in line if isinstance(star, int)] for line in constellation["lines"]]


def numbers(culture):
    """
    Args:
        culture: The parsed index.json of the sky culture.

    Returns:
        The sorted HIP numbers its figures use.
    """
    return sorted({star for constellation in culture["constellations"] for line in polylines(constellation) for star in line})


def vertex(hip, mapping, points):
    """
    Args:
        hip: A HIP number of a figure.
        mapping: The content of tools/hip.json: "hr" maps a HIP number to
            an HR number, "position" maps the rest to [ra, dec, V magnitude].
        points: The rounded [ra, dec, V magnitude] of the Yale catalogue per HR number.

    Returns:
        The star's [ra, dec, V magnitude].
    """
    key = str(hip)
    if key in mapping["hr"]:
        return points[str(mapping["hr"][key])]
    if key in mapping["position"]:
        return mapping["position"][key]
    raise SystemExit(f"HIP {hip}: neither an HR number nor a position in {MAPPING.name}")


def figures(culture, mapping, points):
    """
    Args:
        culture: The parsed index.json of the sky culture.
        mapping: The content of tools/hip.json.
        points: The rounded [ra, dec, V magnitude] of the Yale catalogue per HR number.

    Returns:
        Per constellation its IAU abbreviation, Latin name, zodiac flag and
        polylines of [ra, dec, V magnitude] vertices.
    """
    return [
        [
            constellation["iau"],
            constellation["common_name"]["english"],
            constellation["iau"] in ZODIAC,
            [[vertex(hip, mapping, points) for hip in line] for line in polylines(constellation)],
        ]
        for constellation in culture["constellations"]
    ]


def module(rows):
    """
    Args:
        rows: What figures returns.

    Returns:
        The LICENCE and CONSTELLATIONS export lines of constellations.js.
    """
    table = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
    return f"export const LICENCE = {json.dumps(LICENCE, separators=(',', ':'))};\nexport const CONSTELLATIONS = {table};\n"


def main():
    parser = argparse.ArgumentParser(description="Write the CONSTELLATIONS export line from local input files.")
    parser.add_argument("culture", type=pathlib.Path, help="index.json of the western_SnT sky culture")
    parser.add_argument("mapping", type=pathlib.Path, help="HIP numbers to HR numbers or positions, tools/hip.json")
    parser.add_argument("points", type=pathlib.Path, help="rounded [ra, dec, V magnitude] per HR number")
    parser.add_argument("target", type=pathlib.Path, help="file to write")
    args = parser.parse_args()
    inputs = [json.loads(path.read_text(encoding="utf-8")) for path in (args.culture, args.mapping, args.points)]
    args.target.write_text(module(figures(*inputs)), encoding="utf-8")


if __name__ == "__main__":
    main()
