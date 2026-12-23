import re

IAU_URL = "https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt"
IAU_SHA256 = "84fac0c90f1b19abc491c2793469e0caa7b003ad1bc93a790ca41147010d0eb0"
IAU_ROW = re.compile(r"^\S+\s+(?P<name>\S.*?)\s+HR (?P<hr>\d+)\s")


def iau(text):
    """
    Args:
        text: Content of the IAU-CSN list.

    Returns:
        The IAU name per HR number, with diacritics.
    """
    names = {}
    for line in text.splitlines():
        match = IAU_ROW.match(line)
        if match and not line.startswith(("#", "$")):
            names.setdefault(int(match.group("hr")), match.group("name"))
    return names


def rows(selected, names):
    """
    Args:
        selected: What tools.stars.brightest_first returns.
        names: IAU names per HR number.

    Returns:
        One row per star, in its order: IAU name or "", designation,
        constellation, spectral type, parallax in arcseconds, Wikidata item.
    """
    return [
        [
            names[hr] if hr in names else "",
            star.designation,
            star.constellation,
            star.type,
            None if star.parallax is None else float(round(star.parallax, 4)),
            star.item,
        ]
        for hr, star in selected
    ]
