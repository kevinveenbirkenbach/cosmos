import unittest

from tools.core import ROLE_PATH, lookups
from tools.core.tests import places, tree

CORE = {"plugins/lookup/config.py": "", "roles/svc-other/lookup_plugins/other.py": ""}


def check(role):
    with tree({**CORE, **{f"{ROLE_PATH}/{name}": text for name, text in role.items()}}) as core:
        result = lookups.check(core, core / ROLE_PATH)
    return places(result.rejected), places(result.unchecked)


class Lookups(unittest.TestCase):
    def test_a_plugin_of_core_and_a_dotted_name_are_accepted(self):
        text = "a: \"{{ lookup('config', b) }}\"\nc: \"{{ query('ansible.builtin.file', d) }}\"\n"
        self.assertEqual(check({"vars/main.yml": text}), ([], []))

    def test_a_missing_plugin_is_rejected_in_every_form(self):
        for call in ("lookup('none', a)", 'query("none", a)', "q( 'none' )", 'lookup(\\"none\\", a)', "lookup(''none'', a)", "lookup(\n    'none')", "lookup ('none')", "{'a': {'b': 1}} | c(q('none'))"):
            with self.subTest(call):
                self.assertEqual(check({"templates/a.j2": f"\n{{{{ {call} }}}}\n"}), ([("templates/a.j2", 2)], []))

    def test_a_name_from_variables_is_reported_as_not_checked(self):
        for call in ("lookup(name, a)", "lookup('con' ~ 'fig', a)", "query(name)", "q(name)"):
            with self.subTest(call):
                self.assertEqual(check({"templates/a.j2": f"{{{{ {call} }}}}"}), ([], [("templates/a.j2", 1)]))

    def test_a_plugin_of_the_role_is_accepted(self):
        self.assertEqual(check({"vars/main.yml": "a: \"{{ lookup('own') }}\"", "lookup_plugins/own.py": ""}), ([], []))

    def test_a_plugin_of_another_role_is_reported_as_not_checked(self):
        self.assertEqual(check({"vars/main.yml": "a: \"{{ lookup('other') }}\""}), ([], [("vars/main.yml", 1)]))

    def test_a_condition_outside_jinja_calls_a_lookup(self):
        self.assertEqual(check({"tasks/main.yml": "- shell: a\n  when: lookup('none')\n"}), ([("tasks/main.yml", 2)], []))

    def test_code_and_text_of_a_template_outside_jinja_call_no_lookup(self):
        text = "// lookup('none')\nq('#menu'); {{ a }} query('none') {% if b %} q('none') {% endif %}\n"
        self.assertEqual(check({"templates/a.js.j2": text}), ([], []))

    def test_other_functions_and_comments_call_no_lookup(self):
        self.assertEqual(check({"tasks/main.yml": "# lookup('none')\n- shell: nslookup('none') || page.query('none')\n"}), ([], []))
