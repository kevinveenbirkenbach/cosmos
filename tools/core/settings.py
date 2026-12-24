import re
import shlex
import tomllib

from tools.core import BrokenCheckout

RUNNER = "scripts/tests/code/run.sh"
DEFAULTS = "default.env"
PROJECT = "pyproject.toml"
REPORT = "build/test-reports/lint.xml"
COMMAND = re.compile(r'-m pytest "\$\{_targets\[@\]\}" (.*?)\|\|', re.DOTALL)
VARIABLE = re.compile(r"\$\{(\w+)(?::-([^}]*))?\}")
ASSIGNMENT = re.compile(r"^(\w+)=(.*)$", re.MULTILINE)


def project(core):
    """
    Args:
        core: The core checkout.

    Returns:
        The content of its pyproject.toml.

    Raises:
        BrokenCheckout: The file is no TOML.
    """
    try:
        return tomllib.loads((core / PROJECT).read_text(encoding="utf-8"))
    except tomllib.TOMLDecodeError as problem:
        raise BrokenCheckout(f"{core / PROJECT}: {problem}") from problem


def options(core):
    """
    Args:
        core: The core checkout.

    Returns:
        The pytest arguments of core's own test runner, its variables filled
        from default.env, the report written to REPORT.

    Raises:
        BrokenCheckout: The runner holds no such call or an unknown variable.
    """
    calls = COMMAND.findall((core / RUNNER).read_text(encoding="utf-8").replace("\\\n", " "))
    if len(calls) != 1:
        raise BrokenCheckout(f"{core / RUNNER}: {len(calls)} pytest calls over _targets, expected 1")
    known = {**dict(ASSIGNMENT.findall((core / DEFAULTS).read_text(encoding="utf-8"))), "_junit_report": REPORT}

    def fill(match):
        name, fallback = match.groups()
        if name not in known and fallback is None:
            raise BrokenCheckout(f"{core / RUNNER}: {name} is set neither there nor in {DEFAULTS}")
        return known[name] if name in known else fallback

    return [VARIABLE.sub(fill, argument) for argument in shlex.split(calls[0])]


def folders(core, pattern):
    """
    Args:
        core: The core checkout.
        pattern: A pattern of the lint suite, folder/**/file.

    Returns:
        The folders it names, relative to the checkout.

    Raises:
        BrokenCheckout: The pattern has another form, or its folder does not
            exist; one with a wildcard may name none.
    """
    folder, deep, _ = pattern.partition("/**/")
    found = sorted(path.relative_to(core).as_posix() for path in core.glob(folder) if path.is_dir())
    if not deep or not (found or "*" in folder):
        raise BrokenCheckout(f"{core / PROJECT}: the lint suite names {pattern}, expected an existing folder and /**/")
    return found


def targets(core):
    """
    Args:
        core: The core checkout.

    Returns:
        The folders of core's lint suite, relative to the checkout.

    Raises:
        BrokenCheckout: pyproject.toml names no lint suite, or one with a
            pattern that cannot be read.
    """
    suites = project(core).get("tool", {}).get("passledger", {}).get("suite", [])
    patterns = [pattern for suite in suites if suite.get("name") == "lint" for pattern in suite.get("tests", [])]
    if not patterns:
        raise BrokenCheckout(f"{core / PROJECT}: no passledger suite named lint with tests")
    return [folder for pattern in patterns for folder in folders(core, pattern)]
