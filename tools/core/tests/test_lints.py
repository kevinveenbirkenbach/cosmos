import os
import pathlib
import subprocess
import sys
from unittest import TestCase, mock

from tools.core import BrokenCheckout
from tools.core.lints import LOG, run
from tools.core.settings import REPORT
from tools.core.tests import tree
from tools.core.tests.test_settings import CORE


def pytest(status, given):
    """
    Args:
        status: The exit code to end with.
        given: Takes the environment of the call.

    Returns:
        A stand-in for subprocess.run that leaves a report in the checkout.
    """

    def leave_report(_, *, cwd, env, **__):
        given.update(env)
        (cwd / REPORT).write_text("<testsuites />", encoding="utf-8")
        return subprocess.CompletedProcess([], status)

    return leave_report


class Run(TestCase):
    def test_a_run_without_a_new_report_ends_as_a_broken_checkout_and_leaves_no_old_one(self):
        silent = mock.patch.object(subprocess, "run", return_value=subprocess.CompletedProcess([], 0))
        with tree({**CORE, REPORT: "<testsuites />"}) as core, silent:
            with self.assertRaises(BrokenCheckout):
                run(core)
            self.assertFalse((core / REPORT).exists())

    def test_a_run_that_stops_early_ends_as_a_broken_checkout_even_with_a_new_report(self):
        for status in (2, 5):
            with self.subTest(status=status), tree(CORE) as core, mock.patch.object(subprocess, "run", pytest(status, {})):
                with self.assertRaises(BrokenCheckout):
                    run(core)

    def test_core_finds_the_tools_beside_its_python_and_nothing_that_narrows_the_suite(self):
        given = {}
        with tree(CORE) as core, mock.patch.dict(os.environ, {"lint_scope": "role", "PYTEST_ADDOPTS": "-x"}), mock.patch.object(subprocess, "run", pytest(1, given)):
            self.assertEqual(run(core), (core / REPORT, core / LOG))
        self.assertEqual(given["PATH"].split(os.pathsep)[0], str(pathlib.Path(sys.executable).parent))
        self.assertFalse({"lint_scope", "PYTEST_ADDOPTS"} & set(given))
