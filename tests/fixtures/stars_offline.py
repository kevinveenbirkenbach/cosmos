import json
import pathlib
import sys

import tools.stars.__main__ as stars

answers = json.loads(pathlib.Path(sys.argv.pop(1)).read_text(encoding="utf-8"))
stars.EXCEPTIONS = pathlib.Path(sys.argv.pop(1))


def bindings(query, codes, _block):
    return [row for row in answers[query.name] if row["code"] in codes]


stars.bindings = bindings
stars.main()
