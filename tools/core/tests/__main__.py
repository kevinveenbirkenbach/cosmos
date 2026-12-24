import argparse
import inspect
import os
import pathlib
import sys
import unittest

from tools.core import ROOT


class ListResult(unittest.TextTestResult):
    def __init__(self, *arguments, **options):
        super().__init__(*arguments, **options)
        self.results = {}

    def startTest(self, test):
        super().startTest(test)
        self.results[test] = "pass"

    def addError(self, test, err):
        super().addError(test, err)
        self.results[test] = "fail"

    def addFailure(self, test, err):
        super().addFailure(test, err)
        self.results[test] = "fail"

    def addSkip(self, test, reason):
        super().addSkip(test, reason)
        self.results[test] = "skip"

    def addSubTest(self, test, subtest, err):
        super().addSubTest(test, subtest, err)
        if err is not None:
            self.results[test] = "fail"


def line(result, test):
    """
    Args:
        result: pass, fail or skip.
        test: The test case it belongs to.

    Returns:
        Its line of the public test list.
    """
    return f"{result} {os.path.relpath(inspect.getfile(type(test)))} > {'.'.join(test.id().split('.')[-2:])}\n"


def listed(suite, output):
    """
    Args:
        suite: The unittest suite to run.
        output: The open test list to append to.

    Returns:
        Whether the suite holds a test and all of them passed.
    """
    result = unittest.TextTestRunner(stream=sys.stderr, resultclass=ListResult, verbosity=2).run(suite)
    output.writelines(line(outcome, test) for test, outcome in result.results.items())
    return result.wasSuccessful() and result.testsRun > 0


def main():
    """
    Exit codes:
        0: Every test passed.
        1: A test failed, or there is none.
    """
    parser = argparse.ArgumentParser(prog="python3 -m tools.core.tests", description="Run the unit tests of tools.core and append one line per test to the public test list.")
    parser.add_argument("list", type=pathlib.Path, help="test list to append to")
    path = parser.parse_args().list
    suite = unittest.defaultTestLoader.discover(str(pathlib.Path(__file__).parent), top_level_dir=str(ROOT))
    with path.open("a", encoding="utf-8") as output:
        raise SystemExit(0 if listed(suite, output) else 1)


if __name__ == "__main__":
    main()
