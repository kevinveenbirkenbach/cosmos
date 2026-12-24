import argparse
import pathlib
import re

from tools.core import BrokenCheckout
from tools.core.settings import PROJECT, project

NAMES = (
    "ansible",
    "babel",
    "backup-docker-to-local",
    "bcrypt",
    "cryptography",
    "humanfriendly",
    "import-linter",
    "jinja2",
    "passledger",
    "pytest",
    "pytest-xdist",
    "pyyaml",
    "requests",
    "ruamel-yaml",
)
NAME = re.compile(r"[\w.-]+")


def needs(core):
    """
    Args:
        core: The core checkout.

    Returns:
        The requirement of every package core's lints import, as core's
        pyproject.toml pins it.

    Raises:
        BrokenCheckout: The checkout has no pyproject.toml, or that file does
            not list a package.
    """
    if not (core / PROJECT).is_file():
        raise BrokenCheckout(f"{core / PROJECT}: no such file")
    table = project(core).get("project", {})
    listed = [*table.get("dependencies", []), *(item for group in table.get("optional-dependencies", {}).values() for item in group)]
    pinned = {re.sub(r"[-_.]+", "-", NAME.match(item).group(0)).lower(): item for item in listed}
    missing = [name for name in NAMES if name not in pinned]
    if missing:
        raise BrokenCheckout(f"{core / PROJECT}: does not list {', '.join(missing)}")
    return [pinned[name] for name in NAMES]


def main():
    """
    Exit codes:
        0: The requirements are printed, one per line.
        1: The checkout lists not all of them.
    """
    parser = argparse.ArgumentParser(description="Print the packages core's lints import, one requirement per line, with core's own pins.")
    parser.add_argument("core", type=pathlib.Path, help="checkout of infinito-nexus/core")
    try:
        print("\n".join(needs(parser.parse_args().core)))
    except BrokenCheckout as problem:
        raise SystemExit(str(problem)) from problem


if __name__ == "__main__":
    main()
