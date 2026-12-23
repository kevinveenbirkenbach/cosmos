import json
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ENDPOINT = "https://query.wikidata.org/sparql"
AGENT = "cosmos-data/1.0 (star catalogue build tool)"
AT_ONCE = 4


def entity(uri):
    return uri.rsplit("/", 1)[1]


def ask(sparql):
    request = urllib.request.Request(
        ENDPOINT,
        data=urllib.parse.urlencode({"query": sparql, "format": "json"}).encode(),
        headers={"User-Agent": AGENT, "Accept": "application/sparql-results+json"},
    )
    with urllib.request.urlopen(request, timeout=120) as response:
        return json.load(response)["results"]["bindings"]


def bindings(query, codes, block):
    """
    Args:
        query: Path of a SPARQL file whose CODES placeholder lists catalogue codes.
        codes: The catalogue codes to put there, for example "HR 2061".
        block: How many codes one request asks for; the service stops a request
            after a minute and refuses a client that sends too many.

    Returns:
        The result rows of the Wikidata query service, name to value.
    """
    text = query.read_text(encoding="utf-8")
    lists = [" ".join(json.dumps(code) for code in codes[start : start + block]) for start in range(0, len(codes), block)]
    with ThreadPoolExecutor(AT_ONCE) as pool:
        answers = pool.map(lambda listed: ask(text.replace("CODES", listed)), lists)
        return [{name: cell["value"] for name, cell in row.items()} for rows in answers for row in rows]
