import argparse
import pathlib
import shutil
import subprocess
import sys

from tools.core import ROLE_PATH, SOURCE, BrokenCheckout, includes, lookups, merged
from tools.core.lints import LOG, run
from tools.core.report import judge
from tools.core.settings import DEFAULTS, PROJECT, RUNNER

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


def check(core):
    """
    Args:
        core: The core checkout.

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
    print(f"running core's lints, their output goes to {core / LOG}", flush=True)
    verdict = judge(*run(core), [path.relative_to(role).as_posix() for path in role.rglob("*") if path.is_file()])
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
        2: The checkout is missing, broken or incomplete, or its lints did
           not all run.
    """
    parser = argparse.ArgumentParser(prog="python3 -m tools.core", description="Check whether a core checkout accepts the cosmos role; replaces the role in that checkout.")
    parser.add_argument("core", type=pathlib.Path, help="checkout of infinito-nexus/core")
    try:
        rejected = check(parser.parse_args().core.resolve())
    except BrokenCheckout as problem:
        print(problem, file=sys.stderr)
        raise SystemExit(2) from problem
    raise SystemExit(1 if rejected else 0)


if __name__ == "__main__":
    main()
