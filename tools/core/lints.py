import hashlib
import os
import pathlib
import subprocess
import sys

from tools.core import BrokenCheckout
from tools.core.settings import REPORT, options

LOG = "build/test-reports/lint.log"
DISTURBING = ("PYTEST_ADDOPTS", "lint_scope", "FORCE_COLOR", "PY_COLORS")
COMPLETED = (0, 1)
TAIL = 15


def share(files, part, parts):
    """
    Args:
        files: The files of core's lint suite.
        part: The part of the suite, counted from 0.
        parts: The number of parts the suite is split into.

    Returns:
        The files of this part. The path of a file alone decides its part,
        so parts that ran against different commits of core leave out no
        file that both hold.
    """
    return [file for file in files if int(hashlib.sha256(file.encode()).hexdigest(), 16) % parts == part]


def run(core, files):
    """
    Args:
        core: The core checkout with the role in place.
        files: The files of core's lint suite to run, relative to the
            checkout.

    Returns:
        The paths of the JUnit report and of pytest's output.

    Raises:
        BrokenCheckout: There is no file to run, or pytest did not finish or
            wrote no report.
    """
    if not files:
        raise BrokenCheckout(f"{core}: this part holds no lint of core")
    report, log = core / REPORT, core / LOG
    report.parent.mkdir(parents=True, exist_ok=True)
    report.unlink(missing_ok=True)
    environment = {key: value for key, value in os.environ.items() if key not in DISTURBING}
    path = os.pathsep.join([str(pathlib.Path(sys.executable).parent), os.environ["PATH"]])
    with log.open("w", encoding="utf-8") as output:
        status = subprocess.run(
            [sys.executable, "-m", "pytest", *files, *options(core)],
            cwd=core,
            env={**environment, "PATH": path, "PYTHON": sys.executable, "PYTHONDONTWRITEBYTECODE": "1"},
            stdout=output,
            stderr=subprocess.STDOUT,
            check=False,
        ).returncode
    if status not in COMPLETED or not report.is_file():
        tail = "\n".join(log.read_text(encoding="utf-8", errors="replace").splitlines()[-TAIL:])
        raise BrokenCheckout(f"{log}: core's lints did not finish, pytest ended with {status}\n{tail}")
    return report, log
