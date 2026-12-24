import unittest

from tools.core.source import only_jinja, read
from tools.core.tests import tree


def kept(name, text):
    """
    Args:
        name: The path of a file of the role.
        text: Its text, where Y marks what must stay and N what must not.

    Returns:
        Whether every Y and no N is left, at the same lines and columns.
    """
    with tree({name: text}) as role:
        found = read(role, role / name)
    return found.count("Y") == text.count("Y") and "N" not in found and [len(line) for line in found.split("\n")] == [len(line) for line in text.split("\n")]


class Source(unittest.TestCase):
    def test_a_yaml_comment_is_blanked_and_a_number_sign_elsewhere_is_none(self):
        for text in (
            "# N\na: Y # N\n",
            "a: 'it''s # Y' # N\nb: \"\\\" # Y\" # N\nc: Y#Y\n",
            "a: |\n  Y # Y\n\n  # Y\nb: Y # N\n",
            "- a: >-\n    # Y\n  b: Y # N\n",
            "- |\n  # Y\n- Y # N\n",
            "# N {% raw %} N\na: Y {% raw %} N {% endraw %} Y\n",
        ):
            with self.subTest(text):
                self.assertTrue(kept("tasks/main.yml", text))

    def test_a_template_has_no_yaml_comments(self):
        self.assertTrue(kept("templates/a.yml", "# Y {# N\n N #} Y\n"))

    def test_only_the_jinja_of_a_template_is_kept(self):
        for text in ("N {{ Y }} N\nN {%- Y -%} N", "N {{ {'a': {'b': Y}} | c(Y) }} N", "N {{ '}}' ~ Y }} N", "N {{ Y"):
            with self.subTest(text):
                found = only_jinja(text)
                self.assertEqual((found.count("Y"), found.count("N"), len(found)), (text.count("Y"), 0, len(text)))
