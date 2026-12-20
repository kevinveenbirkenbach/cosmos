import pathlib
import sys

import tools.data as data

SOURCES = {
    data.LAND_URL: "land.geojson",
    data.STARS_URL: "stars.json",
    data.IAU_URL: "iau.txt",
    data.CULTURE_URL: "culture.json",
}
directory = pathlib.Path(sys.argv.pop(1))


def fetch(url, sha256):
    return (directory / SOURCES[url]).read_bytes()


data.fetch = fetch
data.main()
