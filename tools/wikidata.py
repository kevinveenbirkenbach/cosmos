import argparse
import json
import pathlib
import re
import urllib.parse
import urllib.request

from tools.data import STARS_SHA256, STARS_URL, fetch, selection

ENDPOINT = "https://query.wikidata.org/sparql"
QUERY = pathlib.Path(__file__).with_name("queries") / "wikidata.rq"
AGENT = "cosmos-data/1.0 (star catalogue build tool)"
ITEM = re.compile(r"/entity/(Q\d+)$")


def bindings(query, codes):
    """
    Args:
        query: Path of a SPARQL file whose CODES placeholder lists catalogue codes.
        codes: The catalogue codes to put there, for example "HR 2061".

    Returns:
        The result rows of the Wikidata query service.
    """
    sparql = query.read_text(encoding="utf-8").replace("CODES", " ".join(json.dumps(code) for code in codes))
    request = urllib.request.Request(
        ENDPOINT,
        data=urllib.parse.urlencode({"query": sparql, "format": "json"}).encode(),
        headers={"User-Agent": AGENT, "Accept": "application/sparql-results+json"},
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        return json.load(response)["results"]["bindings"]


def items(numbers):
    """
    Args:
        numbers: HR numbers of the selected stars.

    Returns:
        The Wikidata item per HR number as a string key: among the items
        carrying the catalogue code and the systems they are part of, the one
        with the most Wikipedia articles, the lower id on a tie.
    """
    best = {}
    for row in bindings(QUERY, [f"HR {int(hr)}" for hr in numbers]):
        hr = row["code"]["value"].removeprefix("HR ")
        for key, links in (("star", "starLinks"), ("system", "systemLinks")):
            if key not in row:
                continue
            item = ITEM.search(row[key]["value"]).group(1)
            rank = (-int(row[links]["value"]), int(item[1:]))
            if hr not in best or rank < best[hr][0]:
                best[hr] = (rank, item)
    return {hr: best[hr][1] for hr in sorted(best, key=int)}


def main():
    parser = argparse.ArgumentParser(description="Write the Wikidata item of every selected catalogue star, keyed by HR number.")
    parser.add_argument("target", type=pathlib.Path, help="JSON file to write, tools/wikidata-hr.json")
    args = parser.parse_args()
    selected = selection(json.loads(fetch(STARS_URL, STARS_SHA256)))
    found = items([hr for _, hr, _, _, _ in selected])
    args.target.write_text(json.dumps(found, indent=1) + "\n", encoding="utf-8")
    print(f"{args.target}: {len(found)} of {len(selected)} stars have a Wikidata item")


if __name__ == "__main__":
    main()
