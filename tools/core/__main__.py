import argparse
import pathlib
import shutil
import subprocess
import sys

from tools.core import ROLE_PATH, SOURCE, BrokenCheckout, includes, lookups, merged
from tools.core.lints import LOG, run, share
from tools.core.report import judge
from tools.core.settings import DEFAULTS, PROJECT, RUNNER, targets

FOLDERS = ("roles", "tests/lint", lookups.PLUGINS)
FILES = (DEFAULTS, PROJECT, RUNNER)


def commit(core):
    """
    Args:
        core: The path given as the core checkout.

    Returns:
        The commit it has checked out.

    Raises:
        BrokenCheckout: A folder or file the check reads is missing, or Git
            finds no commit.
    """
    missing = [name for name in FOLDERS if not (core / name).is_dir()] + [name for name in FILES if not (core / name).is_file()]
    if missing:
        raise BrokenCheckout(f"{core}: no checkout of infinito-nexus/core, it lacks {', '.join(missing)}")
    result = subprocess.run(["git", "rev-parse", "--verify", "HEAD"], cwd=core, capture_output=True, text=True, check=False)
    if result.returncode:
        raise BrokenCheckout(f"{core}: git finds no commit: {result.stderr.strip()}")
    return result.stdout.strip()


def put_role(core):
    """
    Args:
        core: The core checkout.

    Returns:
        The directory in the checkout that now holds a copy of the role.
    """
    target = core / ROLE_PATH
    if target.is_symlink():
        target.unlink()
    elif target.exists():
        shutil.rmtree(target)
    return pathlib.Path(shutil.copytree(SOURCE, target, symlinks=True))


def show(prefix, findings):
    for finding in findings:
        print(f"{prefix}{finding}")


def check(core, part):
    """
    Args:
        core: The core checkout.
        part: The part of core's lints to run, counted from 0, and the number
            of parts they are split into; None runs all of them.

    Returns:
        The number of findings that reject the role.

    Raises:
        BrokenCheckout: The checkout is not one of core, or not every lint
            of core loaded and finished.
    """
    print(f"core {commit(core)}")
    role = put_role(core)
    static = merged(part.check(core, role) for part in (includes, lookups))
    show("", static.rejected)
    show("not checked: ", static.unchecked)
    files = targets(core)
    mine = share(files, *part) if part else files
    print(f"running {len(mine)} of core's {len(files)} lint files, their output goes to {core / LOG}", flush=True)
    verdict = judge(*run(core, mine), [path.relative_to(role).as_posix() for path in role.rglob("*") if path.is_file()])
    show("", verdict.rejected)
    show("skipped by core: ", verdict.skipped)
    if verdict.unfinished:
        raise BrokenCheckout(f"{core / LOG}: core's lints that did not load or finish: {', '.join(verdict.unfinished)}")
    print(f"core itself: {verdict.about_core} findings that do not name the role")
    rejected = len(static.rejected) + len(verdict.rejected)
    print(f"{verdict.ran} lint tests ran: core {'rejects' if rejected else 'accepts'} the role, {rejected} findings, {len(static.unchecked)} paths or names not checked")
    return rejected


def main():
    """
    Exit codes:
        0: Core accepts the role.
        1: At least one finding names the role.
        2: The checkout is missing, broken or incomplete, the part does not
           exist, or its lints did not all run.
    """
    parser = argparse.ArgumentParser(prog="python3 -m tools.core", description="Check whether a core checkout accepts the cosmos role; replaces the role in that checkout.")
    parser.add_argument("core", type=pathlib.Path, help="checkout of infinito-nexus/core")
    parser.add_argument("--part", type=int, nargs=2, metavar=("PART", "PARTS"), help="run one part of core's lints, counted from 0, and the number of parts they are split into; without it all run")
    given = parser.parse_args()
    if given.part and not 0 <= given.part[0] < given.part[1]:
        parser.error(f"there is no part {given.part[0]} of {given.part[1]}; count the parts from 0 and give one below their number")
    try:
        rejected = check(given.core.resolve(), given.part)
    except BrokenCheckout as problem:
        print(problem, file=sys.stderr)
        raise SystemExit(2) from problem
    raise SystemExit(1 if rejected else 0)


if __name__ == "__main__":
    main()
