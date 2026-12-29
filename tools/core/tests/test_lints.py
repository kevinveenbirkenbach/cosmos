import os
import pathlib
import subprocess
import sys
from unittest import TestCase, mock

from tools.core import BrokenCheckout
from tools.core.lints import LOG, run, share
from tools.core.settings import REPORT, targets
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


FILES = [f"tests/lint/{folder}/test_{index}.py" for folder in "abc" for index in range(40)]


class Share(TestCase):
    def test_every_lint_file_belongs_to_exactly_one_part(self):
        for parts in (1, 2, 3):
            with self.subTest(parts=parts):
                shares = [share(FILES, part, parts) for part in range(parts)]
                self.assertCountEqual([file for one in shares for file in one], FILES)
                self.assertTrue(all(shares))

    def test_a_file_core_adds_moves_no_other_one_to_another_part(self):
        for part in (0, 1):
            with self.subTest(part=part):
                self.assertEqual([file for file in share(["tests/lint/a/test_.py", *FILES], part, 2) if file in FILES], share(FILES, part, 2))


class Run(TestCase):
    def test_a_run_without_a_new_report_ends_as_a_broken_checkout_and_leaves_no_old_one(self):
        silent = mock.patch.object(subprocess, "run", return_value=subprocess.CompletedProcess([], 0))
        with tree({**CORE, REPORT: "<testsuites />"}) as core, silent:
            with self.assertRaises(BrokenCheckout):
                run(core, targets(core))
            self.assertFalse((core / REPORT).exists())

    def test_a_part_without_a_lint_ends_as_a_broken_checkout_and_never_as_a_run_of_everything(self):
        given = {}
        with tree(CORE) as core, mock.patch.object(subprocess, "run", pytest(0, given)), self.assertRaises(BrokenCheckout):
            run(core, [])
        self.assertEqual(given, {})

    def test_a_run_that_stops_early_ends_as_a_broken_checkout_even_with_a_new_report(self):
        for status in (2, 5):
            with self.subTest(status=status), tree(CORE) as core, mock.patch.object(subprocess, "run", pytest(status, {})):
                with self.assertRaises(BrokenCheckout):
                    run(core, targets(core))

    def test_core_finds_the_tools_beside_its_python_and_nothing_that_narrows_the_suite(self):
        given = {}
        with tree(CORE) as core, mock.patch.dict(os.environ, {"lint_scope": "role", "PYTEST_ADDOPTS": "-x"}), mock.patch.object(subprocess, "run", pytest(1, given)):
            self.assertEqual(run(core, targets(core)), (core / REPORT, core / LOG))
        self.assertEqual(given["PATH"].split(os.pathsep)[0], str(pathlib.Path(sys.executable).parent))
        self.assertFalse({"lint_scope", "PYTEST_ADDOPTS"} & set(given))
