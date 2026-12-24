import os
import pathlib
import subprocess
import sys

from tools.core import BrokenCheckout
from tools.core.settings import REPORT, options, targets

LOG = "build/test-reports/lint.log"
DISTURBING = ("PYTEST_ADDOPTS", "lint_scope", "FORCE_COLOR", "PY_COLORS")
COMPLETED = (0, 1)
TAIL = 15


def run(core):
    """
    Args:
        core: The core checkout with the role in place.

    Returns:
        The paths of the JUnit report and of pytest's output of core's whole
        lint suite.

    Raises:
        BrokenCheckout: pytest did not finish or wrote no report.
    """
    report, log = core / REPORT, core / LOG
    report.parent.mkdir(parents=True, exist_ok=True)
    report.unlink(missing_ok=True)
    environment = {key: value for key, value in os.environ.items() if key not in DISTURBING}
    path = os.pathsep.join([str(pathlib.Path(sys.executable).parent), os.environ["PATH"]])
    with log.open("w", encoding="utf-8") as output:
        status = subprocess.run(
            [sys.executable, "-m", "pytest", *targets(core), *options(core)],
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
