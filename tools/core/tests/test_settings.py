import unittest

from tools.core import BrokenCheckout
from tools.core.needs import NAMES, needs
from tools.core.settings import DEFAULTS, PROJECT, REPORT, RUNNER, options, targets
from tools.core.tests import tree

CALL = '''"${PYTHON}" -m pytest "${_targets[@]}" -q -n "${workers:-auto}" \\
	--junitxml="${_junit_report}" \\
	-o "python_files=${PATTERN}" || _status=$?
'''
SUITES = '''[[tool.passledger.suite]]
name = "unit"
tests = ["tests/unit/**/test*.py"]

[[tool.passledger.suite]]
name = "lint"
tests = ["tests/lint/**/test*.py", "roles/*/tests/lint/python/**/test*.py"]
'''
CORE = {RUNNER: CALL, DEFAULTS: "PATTERN=test*.py\n", PROJECT: SUITES, "tests/lint/README.md": "", "tests/lint/test_a.py": "", "tests/lint/deep/test_b.py": "", "roles/b/tests/lint/python/test_c.py": ""}


class Settings(unittest.TestCase):
    def test_the_options_of_cores_runner_are_used_with_their_variables_filled(self):
        with tree(CORE) as core:
            self.assertEqual(options(core), ["-q", "-n", "auto", f"--junitxml={REPORT}", "-o", "python_files=test*.py"])

    def test_a_variable_core_sets_nowhere_is_named(self):
        with tree({**CORE, DEFAULTS: ""}) as core, self.assertRaisesRegex(BrokenCheckout, "PATTERN"):
            options(core)

    def test_a_runner_without_the_call_is_a_broken_checkout(self):
        with tree({**CORE, RUNNER: "make test\n"}) as core, self.assertRaisesRegex(BrokenCheckout, RUNNER):
            options(core)

    def test_the_targets_are_all_files_of_the_lint_suite_and_no_other(self):
        with tree(CORE) as core:
            self.assertEqual(targets(core), ["roles/b/tests/lint/python/test_c.py", "tests/lint/deep/test_b.py", "tests/lint/test_a.py"])

    def test_a_lint_folder_without_a_lint_is_a_broken_checkout(self):
        bare = {name: text for name, text in CORE.items() if not name.startswith("tests/lint/") or name.endswith(".md")}
        with tree(bare) as core, self.assertRaisesRegex(BrokenCheckout, PROJECT):
            targets(core)

    def test_a_project_with_an_unreadable_or_unknown_lint_suite_is_a_broken_checkout(self):
        missing, flat = SUITES.replace("tests/lint/**", "tests/none/**"), SUITES.replace("tests/lint/**", "tests/lint/*")
        for project in ("", "[tool", '[[tool.passledger.suite]]\nname = "lint"\n', missing, flat):
            with self.subTest(project), tree({**CORE, PROJECT: project}) as core, self.assertRaisesRegex(BrokenCheckout, PROJECT):
                targets(core)

    def test_no_role_needs_lints_of_its_own(self):
        with tree({name: text for name, text in CORE.items() if not name.startswith("roles/")}) as core:
            self.assertEqual(targets(core), ["tests/lint/deep/test_b.py", "tests/lint/test_a.py"])


class Needs(unittest.TestCase):
    def test_every_package_comes_with_the_pin_of_core(self):
        listed = [f"{name.upper().replace('-', '_')}==1.{index}" for index, name in enumerate(NAMES)]
        project = f"[project]\ndependencies = {listed[:3]}\n[project.optional-dependencies]\ndev = {[*listed[3:], 'other==9']}\n"
        with tree({PROJECT: project}) as core:
            self.assertEqual(needs(core), listed)

    def test_a_package_core_does_not_list_is_named(self):
        with tree({PROJECT: '[project]\ndependencies = ["ansible==1"]\n'}) as core, self.assertRaisesRegex(BrokenCheckout, "pytest-xdist"):
            needs(core)

    def test_a_folder_without_a_project_file_is_named(self):
        with tree({}) as core, self.assertRaisesRegex(BrokenCheckout, PROJECT):
            needs(core)
