import re

IAU_URL = "https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt"
IAU_SHA256 = "84fac0c90f1b19abc491c2793469e0caa7b003ad1bc93a790ca41147010d0eb0"
IAU_ROW = re.compile(r"^\S+\s+(?P<name>\S.*?)\s+HR (?P<hr>\d+)\s")
BSC_NAME = re.compile(r"^\s*(?P<flamsteed>\d*)\s*(?P<bayer>[A-Z][a-z]{1,2})?(?P<index>\d?)\s*(?P<con>[A-Z][A-Za-z]{2})$")
GREEK = {
    "Alp": "α", "Bet": "β", "Gam": "γ", "Del": "δ", "Eps": "ε", "Zet": "ζ", "Eta": "η", "The": "θ",
    "Iot": "ι", "Kap": "κ", "Lam": "λ", "Mu": "μ", "Nu": "ν", "Xi": "ξ", "Omi": "ο", "Pi": "π",
    "Rho": "ρ", "Sig": "σ", "Tau": "τ", "Ups": "υ", "Phi": "φ", "Chi": "χ", "Psi": "ψ", "Ome": "ω",
}
SUPERSCRIPT = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")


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


def designation(field, hr):
    """
    Args:
        field: The catalogue's Name field, for example "58Alp Ori".
        hr: The star's HR number, used when the field holds no designation.

    Returns:
        The Bayer designation with its Greek letter, else the Flamsteed number,
        else "HR <n>", and the constellation abbreviation or "".
    """
    match = BSC_NAME.match(field or "")
    if not match:
        return f"HR {hr}", ""
    con = match.group("con")
    bayer = match.group("bayer")
    if bayer in GREEK:
        return f"{GREEK[bayer]}{match.group('index').translate(SUPERSCRIPT)} {con}", con
    if match.group("flamsteed"):
        return f"{match.group('flamsteed')} {con}", con
    return f"HR {hr}", con


def number(text):
    """
    Args:
        text: A signed catalogue number such as "+1.85" or "+.005", or None.

    Returns:
        The float, or None when the catalogue leaves it blank.
    """
    stripped = (text or "").strip()
    return float(stripped) if stripped else None


def rows(selected, names, items):
    """
    Args:
        selected: The sorted star selection of tools.data.selection.
        names: IAU names per HR number.
        items: Wikidata item ids per HR number as strings.

    Returns:
        One row per selected star, in its order: name, designation,
        constellation, spectral type, B-V, parallax in arcseconds, Wikidata item.
    """
    table = []
    for _, hr, _, _, star in selected:
        label, con = designation(star.get("Name"), hr)
        table.append([
            names.get(hr, ""),
            label,
            con,
            (star.get("SpType") or "").strip(),
            number(star.get("B-V")),
            number(star.get("Parallax")),
            items.get(str(hr), ""),
        ])
    return table
