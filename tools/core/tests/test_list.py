import contextlib
import io
import os
import unittest

from tools.core.tests.__main__ import listed

HERE = os.path.relpath(__file__)


def listing(*names):
    """
    Args:
        names: The methods of the sample case to run.

    Returns:
        The verdict and the lines of the test list.
    """

    class Sample(unittest.TestCase):
        def passes(self):
            self.assertTrue(True)

        def fails(self):
            self.fail()

        def breaks(self):
            raise ValueError

        def fails_in_a_part(self):
            with self.subTest(1):
                self.fail()
            with self.subTest(2):
                pass

        def is_skipped(self):
            self.skipTest("later")

    output = io.StringIO()
    with contextlib.redirect_stderr(io.StringIO()):
        verdict = listed(unittest.TestSuite(Sample(name) for name in names), output)
    return verdict, output.getvalue().splitlines()


class TestList(unittest.TestCase):
    def test_every_test_gets_one_line_with_its_result(self):
        verdict, lines = listing("passes", "is_skipped", "fails", "breaks", "fails_in_a_part")
        self.assertFalse(verdict)
        self.assertEqual([line.split(" ")[0] for line in lines], ["pass", "skip", "fail", "fail", "fail"])
        self.assertEqual(lines[0], f"pass {HERE} > Sample.passes")

    def test_passed_and_skipped_tests_are_a_success(self):
        self.assertTrue(listing("passes", "is_skipped")[0])

    def test_a_run_without_a_test_is_no_success(self):
        self.assertEqual(listing(), (False, []))
