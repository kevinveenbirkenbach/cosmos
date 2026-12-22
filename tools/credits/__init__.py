import ast
import json
import pathlib
import re

PACKAGE = pathlib.Path(__file__).resolve().parent
TOOLS = PACKAGE.parent
ROOT = TOOLS.parent
SOURCE = PACKAGE / "sources.json"
LOCK = TOOLS / "horizon.lock.json"
PIN_CONSTANT = re.compile(r"^([A-Z][A-Z0-9_]*)_(URL|SHA256)$")
COMMIT = re.compile(r"/([0-9a-f]{40})/")
PLACEHOLDER = re.compile(r"\{(author|([A-Z][A-Z0-9_]*)\.commit)\}")


def load():
    """
    Returns:
        The parsed tools/credits/sources.json.
    """
    return json.loads(SOURCE.read_text(encoding="utf-8"))


def constants(path):
    """
    Args:
        path: A Python file under tools/.

    Returns:
        Its module-level string constants, read with ast, name to value.
    """
    return {
        node.targets[0].id: node.value.value
        for node in ast.parse(path.read_text(encoding="utf-8")).body
        if isinstance(node, ast.Assign)
        and len(node.targets) == 1
        and isinstance(node.targets[0], ast.Name)
        and isinstance(node.value, ast.Constant)
        and isinstance(node.value.value, str)
    }


def pins():
    """
    Returns:
        Every pin, name to a dict with url, sha256, commit and file, from the
        <NAME>_URL and <NAME>_SHA256 pairs of the files under tools/, plus
        HORIZON with repository, ref, commit, sha256 and file from the lock.
    """
    found = {}
    for path in sorted(TOOLS.rglob("*.py")):
        values = constants(path)
        for name, value in values.items():
            match = PIN_CONSTANT.match(name)
            if match and match.group(2) == "URL" and f"{match.group(1)}_SHA256" in values:
                commit = COMMIT.search(value)
                found[match.group(1)] = {
                    "url": value,
                    "sha256": values[f"{match.group(1)}_SHA256"],
                    "commit": commit.group(1) if commit else None,
                    "file": path.relative_to(ROOT).as_posix(),
                }
    lock = json.loads(LOCK.read_text(encoding="utf-8"))
    found["HORIZON"] = {**lock, "file": LOCK.relative_to(ROOT).as_posix()}
    return found


def fill(value, source, pinned):
    """
    Args:
        value: A string, list or dict of the source.
        source: The parsed source.
        pinned: What pins returns.

    Returns:
        The value with every {author} and {<NAME>.commit} replaced.
    """
    if isinstance(value, dict):
        return {key: fill(item, source, pinned) for key, item in value.items()}
    if isinstance(value, list):
        return [fill(item, source, pinned) for item in value]
    if not isinstance(value, str):
        return value

    def replace(match):
        if match.group(1) == "author":
            return source["author"]
        commit = pinned.get(match.group(2), {}).get("commit")
        if not commit:
            raise SystemExit(f"{match.group(0)}: no pin {match.group(2)} with a commit")
        return commit

    return PLACEHOLDER.sub(replace, value)


def figure_licence(source):
    """
    Args:
        source: The parsed source.

    Returns:
        The two pairs of the LICENCE line of constellations.js: the inline
        sentence of the entry figures with its url, its licence with its licenceUrl.
    """
    figures = fill(next(entry for entry in source["entries"] if entry["id"] == "figures"), source, pins())
    return [[figures["inline"], figures["url"]], [figures["licence"], figures["licenceUrl"]]]
