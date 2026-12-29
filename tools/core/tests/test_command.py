import contextlib
import io
import subprocess
import sys
from unittest import TestCase, mock

from tools.core import ROLE_PATH, ROOT
from tools.core import __main__ as command
from tools.core.lints import LOG
from tools.core.settings import REPORT
from tools.core.tests import tree
from tools.core.tests.test_report import NODE, failure
from tools.core.tests.test_settings import CORE

ROLE = {"role/tasks/main.yml": "- include_tasks: utils/once/flag.yml\n", "role/templates/a.j2": "{% include name %}\n"}
CHECKOUT = {**CORE, "plugins/lookup/config.py": "", "tasks/utils/once/flag.yml": "", f"{ROLE_PATH}/old.txt": "", "tests/lint/__init__.py": ""}


PASSED = '<testsuites><testcase classname="a" name="b" /></testsuites>'


def ended(*arguments):
    return subprocess.run([sys.executable, "-B", "-m", "tools.core", *arguments], cwd=ROOT, capture_output=True, text=True, check=False)


def checked(role, report, *options):
    """
    Args:
        role: Relative path to text of the files of a cosmos role.
        report: The JUnit report core's lints leave.
        options: Further arguments of the command.

    Returns:
        The exit code, the printed lines, the files of the role in the
        checkout afterwards, and the lint files the command ran.
    """
    git = subprocess.CompletedProcess([], 0, "c0ffee\n", "")
    ran = []

    def leave_report(checkout, files):
        ran.extend(files)
        return checkout / REPORT, log

    with tree({**{f"core/{name}": text for name, text in CHECKOUT.items()}, **role, f"core/{REPORT}": report}) as folder:
        core, output = folder / "core", io.StringIO()
        log = core / LOG
        failed = report.count("</failure>") + report.count("</error>")
        log.write_text("\n".join(["short test summary info", *[f"FAILED {NODE}"] * failed]), encoding="utf-8")
        with (
            mock.patch.object(command, "SOURCE", folder / "role"),
            mock.patch.object(command, "run", leave_report),
            mock.patch.object(command.subprocess, "run", lambda *_, **__: git),
            mock.patch.object(sys, "argv", ["tools.core", str(core), *options]),
            contextlib.redirect_stdout(output),
            contextlib.redirect_stderr(output),
        ):
            try:
                command.main()
            except SystemExit as end:
                placed = sorted(path.relative_to(core / ROLE_PATH).as_posix() for path in (core / ROLE_PATH).rglob("*") if path.is_file())
                return end.code, output.getvalue().splitlines(), placed, ran
    raise AssertionError("the command ended without an exit code")


class Command(TestCase):
    def test_an_accepted_role_replaces_the_one_in_the_checkout_and_exits_0(self):
        code, lines, placed, _ = checked(ROLE, PASSED)
        self.assertEqual((code, placed), (0, ["tasks/main.yml", "templates/a.j2"]))
        self.assertIn("c0ffee", lines[0])
        self.assertEqual([line for line in lines if "templates/a.j2:1:" in line], [line for line in lines if line.startswith("not checked: ")])

    def test_a_missing_file_and_a_lint_that_names_the_role_exit_1(self):
        broken = {"role/tasks/main.yml": "- include_tasks: utils/none.yml\n"}
        self.assertEqual(checked(broken, PASSED)[0], 1)
        self.assertEqual(checked(ROLE, f"<testsuites>{failure('AssertionError: 1:', f'  {ROLE_PATH}/tasks/main.yml:1: a')}</testsuites>")[0], 1)

    def test_failures_about_core_itself_exit_0(self):
        self.assertEqual(checked(ROLE, f"<testsuites>{failure('AssertionError: locale/ is missing')}</testsuites>")[0], 0)

    def test_an_empty_report_exits_2(self):
        self.assertEqual(checked(ROLE, "<testsuites />")[0], 2)

    def test_a_lint_that_did_not_load_exits_2_and_keeps_the_findings(self):
        load = '<testcase classname="" name="tests.lint.test_load"><error>ImportError</error></testcase>'
        code, lines, *_ = checked(ROLE, f"<testsuites>{load}{failure('AssertionError: 1:', f'  {ROLE_PATH}/tasks/main.yml:1: a')}</testsuites>")
        self.assertEqual(code, 2)
        self.assertEqual(len([line for line in lines if line.startswith(f"ansible/{ROLE_PATH}/tasks/main.yml:1:")]), 1)

    def test_an_empty_folder_exits_2_and_names_it(self):
        with tree({}) as folder:
            result = ended(str(folder))
        self.assertEqual(result.returncode, 2)
        self.assertIn(folder.name, result.stderr)

    def test_two_parts_run_every_lint_file_once_and_without_a_part_all_run(self):
        *_, whole = checked(ROLE, PASSED)
        halves = [file for part in ("0", "1") for file in checked(ROLE, PASSED, "--part", part, "2")[-1]]
        self.assertEqual(whole, sorted(name for name in CHECKOUT if name.rpartition("/")[2].startswith("test_")))
        self.assertCountEqual(halves, whole)

    def test_a_part_that_does_not_exist_exits_2_and_names_it(self):
        for part, parts in (("2", "2"), ("-1", "2"), ("0", "0")):
            with self.subTest(part=part, parts=parts), tree({}) as folder:
                result = ended(str(folder), "--part", part, parts)
                self.assertEqual(result.returncode, 2)
                self.assertIn(f"no part {part} of {parts}", result.stderr)

    def test_a_part_without_the_number_of_parts_exits_2(self):
        with tree({}) as folder:
            result = ended(str(folder), "--part", "0")
        self.assertEqual(result.returncode, 2)
        self.assertIn("--part", result.stderr)

    def test_a_missing_argument_exits_2(self):
        self.assertEqual(ended().returncode, 2)
