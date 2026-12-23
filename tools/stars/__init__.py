import json
import pathlib
from decimal import Decimal
from typing import NamedTuple

CATALOGUE = pathlib.Path(__file__).with_name("stars.json")
EXCEPTIONS = pathlib.Path(__file__).with_name("exceptions.json")
MAGNITUDE_LIMIT = Decimal("4.5")


class Star(NamedTuple):
    ra: Decimal
    dec: Decimal
    vmag: Decimal
    type: str
    parallax: Decimal | None
    designation: str
    constellation: str
    item: str


def load(path):
    """
    Args:
        path: A file written by tools.stars, for cosmos CATALOGUE.

    Returns:
        The Star per HR number: J2000 position in degrees, V magnitude, spectral
        type or "", parallax in arcseconds or None, designation, constellation
        abbreviation or "", Wikidata item of its articles.
    """
    return {int(hr): Star(*row) for hr, row in json.loads(path.read_text(encoding="utf-8"), parse_float=Decimal, parse_int=Decimal).items()}


def brightest_first(stars):
    """
    Args:
        stars: What load returns.

    Returns:
        Its (HR number, Star) pairs in the order cosmos draws them.
    """
    return sorted(stars.items(), key=lambda entry: (entry[1].vmag, entry[0]))
