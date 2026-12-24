import unittest
from xml.sax.saxutils import escape

from tools.core import ROLE_PATH, BrokenCheckout
from tools.core.report import judge
from tools.core.tests import places, tree

FILES = ("README.md", "files/a name.js", "meta/services.yml", "tasks/main.yml")
LINT = "tests.lint.ansible.roles.test_rule.TestRule"
NODE = "tests/lint/ansible/roles/test_rule.py::TestRule::test_rule"
SPEC = f"{ROLE_PATH}/tests/e2e/playwright/a.js"


def problem(tag, classname, name, *lines):
    text = "\n".join(["tests/lint/test_rule.py:9: in test_rule", *(f"E   {line}" for line in lines)])
    return f'<testcase classname="{classname}" name="{name}"><{tag}>{escape(text)}</{tag}></testcase>'


def failure(*lines):
    return problem("failure", LINT, "test_rule", *lines)


def verdict(*cases, summary=None):
    """
    Args:
        cases: The testcase elements of the report.
        summary: The lines of the log's summary, None for one line per
            failure.

    Returns:
        The Verdict over them.
    """
    listed = "".join(cases).count("</failure>") + "".join(cases).count("</error>")
    lines = [f"FAILED {NODE}"] * listed if summary is None else summary
    files = {
        "lint.xml": f"<testsuites><testsuite>{''.join(cases)}</testsuite></testsuites>",
        "lint.log": "\n".join(["FAILED before the summary", "=== short test summary info ===", *lines, "1 failed in 1s"]),
    }
    with tree(files) as folder:
        return judge(folder / "lint.xml", folder / "lint.log", FILES)


class Report(unittest.TestCase):
    def test_a_finding_carries_its_file_line_and_lint(self):
        result = verdict(failure(f"AssertionError: ['{SPEC}:8'] is not false : 1 place:", f"  - {SPEC}:8: `await page.waitForTimeout(500);`"))
        self.assertEqual((places(result.rejected), result.about_core, result.ran), ([("tests/e2e/playwright/a.js", 8)], 0, 1))
        self.assertIn("tests/lint/ansible/roles/test_rule.py", str(result.rejected[0]))
        self.assertIn(f"ansible/{SPEC}:8:", str(result.rejected[0]))

    def test_every_place_of_one_failure_is_a_finding(self):
        result = verdict(failure("AssertionError: 3 places:", f"  {ROLE_PATH}/tasks/main.yml:3: a", "  roles/web-app-other/tasks/main.yml:4: b", f"  {ROLE_PATH}/meta/services.yml:5: c"))
        self.assertEqual(places(result.rejected), [("tasks/main.yml", 3), ("meta/services.yml", 5)])

    def test_deeper_lines_belong_to_the_file_above_them(self):
        result = verdict(failure("AssertionError: rules:", f"  - {ROLE_PATH}/README.md:", "      * no Overview", "      * no Features", "  - roles/web-app-other/README.md:", "      * no License"))
        self.assertEqual(places(result.rejected), [("README.md", 0)])
        self.assertIn("no Overview", result.rejected[0].text)
        self.assertIn("no Features", result.rejected[0].text)
        self.assertNotIn("no License", result.rejected[0].text)

    def test_line_numbers_below_the_file_are_findings_of_their_own(self):
        result = verdict(failure("AssertionError: defaults:", f"  {ROLE_PATH}/files/a name.js:", "    line 3: A", "    line 7: B"))
        self.assertEqual(places(result.rejected), [("files/a name.js", 3), ("files/a name.js", 7)])

    def test_a_failure_without_a_body_is_read_from_its_first_line(self):
        result = verdict(failure(f'yaml.scanner.ScannerError: in "/tmp/core/{ROLE_PATH}/meta/services.yml", line 4, column 2'))
        self.assertEqual(places(result.rejected), [("meta/services.yml", 4)])

    def test_the_bare_name_of_the_role_is_a_finding(self):
        result = verdict(failure("AssertionError: no licence:", "  - web-app-cst-cosmos: no meta/license.yml"), failure("AssertionError: no lifecycle:", "  - web-app-cst-cosmos"), failure("AssertionError: Lists differ: [] != ['2 roles without a licence:\\nweb-app-cst-cosmos']"))
        self.assertEqual((places(result.rejected), result.about_core), ([("", 0)] * 3, 0))

    def test_failures_about_core_and_similar_names_are_only_counted(self):
        result = verdict(
            failure("FileNotFoundError: locale/de/LC_MESSAGES/core.po"),
            failure("AssertionError: 1 place:", "  roles/web-app-cst-cosmos-next/tasks/main.yml:3: a"),
            f'<testcase classname="{LINT}" name="test_other" />',
        )
        self.assertEqual((result.rejected, result.about_core, result.ran), ([], 2, 3))

    def test_a_report_without_a_test_or_cut_short_is_a_broken_checkout(self):
        for cases in ((), ("<testcase",)):
            with self.subTest(cases), self.assertRaises(BrokenCheckout):
                verdict(*cases)

    def test_a_lint_that_did_not_load_or_finish_is_named(self):
        crash = f'<testcase classname="{LINT}" name="test_rule"><failure message="worker \'gw1\' crashed while running \'a\'"></failure></testcase>'
        load = problem("error", "", "tests.lint.test_load", "SyntaxError: invalid syntax")
        setup = problem("error", "tests.lint.test_setup.TestSetup", "test_a", "KeyError: 'a'")
        abort = problem("failure", "tests.lint.test_abort.TestAbort", "test_a", "TypeError: 'NoneType' object is not subscriptable")
        package = problem("failure", "tests.lint.test_package.TestPackage", "test_a", "ModuleNotFoundError: No module named 'a'")
        result = verdict(crash, load, setup, abort, package, failure(f"AssertionError: {ROLE_PATH}/README.md:2: a"))
        self.assertEqual(result.unfinished, ["tests/lint/ansible/roles/test_rule.py", "tests/lint/test_load.py", "tests/lint/test_setup.py", "tests/lint/test_abort.py", "tests/lint/test_package.py"])
        self.assertEqual((places(result.rejected), result.about_core), ([("README.md", 2)], 0))

    def test_only_the_exception_that_ended_a_lint_counts(self):
        chained = ("AssertionError: a", "\nDuring handling of the above exception, another exception occurred:\ntests/lint/test_rule.py:12: in test_rule\nE   KeyError: 'a'")
        quoted = ("ValueError: cannot read the task", "assert that the port is free")
        self.assertEqual(len(verdict(failure(*chained)).unfinished), 1)
        self.assertEqual(len(verdict(failure(*quoted)).unfinished), 1)
        self.assertEqual(verdict(failure("assert [] == ['a']", "", "  KeyError: 'a'")).unfinished, [])

    def test_a_skipped_lint_is_named_and_not_counted_as_run(self):
        skipped = f'<testcase classname="{LINT}" name="test_other"><skipped message="no tool" /></testcase>'
        result = verdict(skipped, f'<testcase classname="{LINT}" name="test_rule" />')
        self.assertEqual((result.ran, len(result.skipped)), (1, 1))
        with self.assertRaises(BrokenCheckout):
            verdict(skipped)

    def test_a_test_with_skipped_subtests_counts_once(self):
        skipped = '<skipped message="no tool" />' * 4
        case = f'<testcase classname="{LINT}" name="test_other">{skipped}</testcase>'
        self.assertEqual(verdict(case, f'<testcase classname="{LINT}" name="test_rule" />').ran, 1)

    def test_a_path_that_only_begins_like_a_file_of_the_role_is_another_one(self):
        result = verdict(failure("AssertionError: 3 places:", f"  {ROLE_PATH}/tasks/nope.yml:4: a", f"  {ROLE_PATH}/meta/services.yml.bak:5: b", f"  {ROLE_PATH}/README.md: line 6: c"))
        self.assertEqual(places(result.rejected), [("tasks/nope.yml", 4), ("meta/services.yml.bak", 5), ("README.md", 6)])


class Subtests(unittest.TestCase):
    def test_a_failure_names_the_role_in_the_parameters_of_its_subtest(self):
        failed = "".join(f"<failure>E   AssertionError: {number}</failure>" for number in range(4))
        case = f'<testcase classname="{LINT}" name="test_rule">{failed}</testcase>'
        named = (f"'{ROLE_PATH}/tasks/main.yml'", "'roles/web-app-other/tasks/main.yml'", "'web-app-cst-cosmos'")
        summary = [*(f'SUBFAILED(role="{name}") {NODE} - ValueError: a - b' for name in named), "ERROR in a longer message", "FAILED too", f"FAILED {NODE} - ValueError: 3"]
        result = verdict(case, summary=summary)
        self.assertEqual((places(result.rejected), result.about_core), ([("tasks/main.yml", 0), ("", 0)], 2))

    def test_a_log_that_does_not_fit_the_report_is_a_broken_checkout(self):
        for summary in ([], [f"FAILED {NODE}"] * 2, ["SUBFAILED in a form of its own"]):
            with self.subTest(summary), self.assertRaises(BrokenCheckout):
                verdict(failure("ValueError: a"), summary=summary)
