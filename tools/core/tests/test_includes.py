import unittest

from tools.core import ROLE_PATH, includes
from tools.core.tests import places, tree

CORE = {
    "roles/sys-svc-proxy/templates/cdn.conf.j2": "",
    "roles/svc-stack/tasks/consumer.yml": "",
    "roles/svc-stack/vars/extra.yml": "",
    "roles/svc-stack/vars/prod/main.yml": "",
    "tasks/utils/once/flag.yml": "",
}


def check(role):
    with tree({**CORE, **{f"{ROLE_PATH}/{name}": text for name, text in role.items()}}) as core:
        result = includes.check(core, core / ROLE_PATH)
    return places(result.rejected), places(result.unchecked)


class JinjaIncludes(unittest.TestCase):
    def test_a_core_template_that_exists_is_accepted(self):
        text = "{% include 'roles/sys-svc-proxy/templates/cdn.conf.j2' %}\n{%- from \"roles/sys-svc-proxy/templates/cdn.conf.j2\" import a with context -%}\n"
        self.assertEqual(check({"templates/a.j2": text}), ([], []))

    def test_a_missing_core_template_is_rejected_with_its_line(self):
        for statement in ("include 'roles/x/templates/a.j2'", "import 'roles/x/templates/a.j2' as a", "from 'roles/x/templates/a.j2' import a", "extends 'roles/x/templates/a.j2'"):
            with self.subTest(statement):
                self.assertEqual(check({"templates/a.j2": f"server\n{{\n  {{% {statement} %}}\n}}\n"}), ([("templates/a.j2", 3)], []))

    def test_a_missing_core_template_is_rejected_in_every_rendered_folder(self):
        text = "a: |\n  {% include 'roles/x/templates/a.j2' %}\n"
        for folder in ("defaults", "handlers", "meta", "tasks", "vars"):
            with self.subTest(folder):
                self.assertEqual(check({f"{folder}/main.yml": text}), ([(f"{folder}/main.yml", 2)], []))

    def test_a_path_from_variables_is_reported_as_not_checked(self):
        for path in ("page", "'roles/' ~ name ~ '/a.j2'", "'roles/a' + b", "['roles/x/templates/a.j2', 'b']"):
            with self.subTest(path):
                self.assertEqual(check({"templates/a.j2": f"\n{{% include {path} %}}\n"}), ([], [("templates/a.j2", 2)]))

    def test_an_own_template_is_accepted_and_an_unknown_one_not_checked(self):
        role = {"templates/a.j2": "{% include 'part.j2' %}\n{% include 'other.j2' %}\n", "templates/part.j2": ""}
        self.assertEqual(check(role), ([], [("templates/a.j2", 2)]))

    def test_jinja_comments_and_raw_blocks_name_nothing(self):
        text = "{# {% include 'roles/x/a.j2' %}\n#}{% raw %}{% include 'roles/x/a.j2' %}{% endraw %}\n{% include 'roles/x/b.j2' %}"
        self.assertEqual(check({"templates/a.j2": text}), ([("templates/a.j2", 3)], []))

    def test_a_served_file_is_not_rendered(self):
        self.assertEqual(check({"files/a.js": "{% include 'roles/x/a.j2' %}"}), ([], []))


class TaskIncludes(unittest.TestCase):
    def test_a_shared_task_file_of_core_and_an_own_one_are_accepted(self):
        text = "- include_tasks: utils/once/flag.yml\n- ansible.builtin.import_tasks: 'own.yml' # why\n- name: a\n  include_tasks:\n    file: own.yml\n"
        self.assertEqual(check({"tasks/main.yml": text, "tasks/own.yml": ""}), ([], []))

    def test_a_missing_task_file_is_rejected_in_every_form(self):
        for text in ("- include_tasks: utils/x.yml\n", '- import_tasks: "utils/x.yml"\n', "- ansible.builtin.include_tasks:\n    apply:\n      file: own.yml\n    file: utils/x.yml\n"):
            with self.subTest(text):
                rejected, unchecked = check({"tasks/main.yml": f"---\n{text}", "tasks/own.yml": ""})
                self.assertEqual((rejected, unchecked), ([("tasks/main.yml", text.count("\n") + 1)], []))

    def test_a_task_path_from_variables_is_reported_as_not_checked(self):
        for value in ('"{{ item }}.yml"', "utils/{{ item }}.yml", "{file: a.yml}", "a.yml tags=b"):
            with self.subTest(value):
                self.assertEqual(check({"tasks/main.yml": f"- include_tasks: {value}\n"}), ([], [("tasks/main.yml", 1)]))

    def test_a_literal_path_below_core_or_the_role_is_looked_up_there(self):
        for value, own in (
            ("\"{{ lookup('path_absolute', 'roles/svc-stack/tasks/consumer.yml') }}\"", False),
            ("'{{ playbook_dir }}/tasks/utils/once/flag.yml'", False),
            ('"{{ role_path }}/tasks/own.yml"', True),
        ):
            with self.subTest(value):
                role = {"tasks/main.yml": f"- include_tasks: {value} # why\n", "tasks/own.yml": ""}
                self.assertEqual(check(role), ([], []))
                missing = {"tasks/main.yml": role["tasks/main.yml"].replace(".yml", "s.yml")}
                self.assertEqual(check(missing if own else {**role, **missing}), ([("tasks/main.yml", 1)], []))

    def test_a_handler_includes_like_a_task(self):
        text = "- include_tasks: own.yml\n- include_tasks: none.yml\n"
        self.assertEqual(check({"handlers/main.yml": text, "handlers/own.yml": ""}), ([("handlers/main.yml", 2)], []))

    def test_an_include_in_an_unknown_form_is_reported_as_not_checked(self):
        for text in ("- {name: a, include_role: {name: svc-none}}", '- "include_tasks": none.yml', "- &a include_tasks: none.yml", "- action: include_tasks none.yml"):
            with self.subTest(text):
                self.assertEqual(check({"tasks/main.yml": f"{text}\n"}), ([], [("tasks/main.yml", 1)]))

    def test_a_role_of_core_with_its_files_is_accepted(self):
        text = "- name: a\n  include_role:\n    name: svc-stack\n    tasks_from: consumer.yml\n    vars_from: extra\n"
        self.assertEqual(check({"tasks/main.yml": text}), ([], []))
        self.assertEqual(check({"tasks/main.yml": text.replace("extra", "prod")}), ([], []))

    def test_a_missing_role_and_a_missing_file_of_a_role_are_rejected(self):
        text = "- import_role:\n    name: svc-none\n- include_role:\n    name: svc-stack\n    tasks_from: none.yml\n    vars_from: none\n"
        self.assertEqual(check({"tasks/main.yml": text}), ([("tasks/main.yml", line) for line in (2, 5, 6)], []))

    def test_a_role_from_variables_is_reported_as_not_checked(self):
        text = '- include_role:\n    name: "{{ item }}"\n- include_role:\n    name: svc-stack\n    tasks_from: "{{ item }}"\n- include_role: name=svc-stack\n- import_role:\n    public: true\n'
        self.assertEqual(check({"tasks/main.yml": text}), ([], [("tasks/main.yml", line) for line in (2, 5, 6, 7)]))

    def test_a_comment_names_nothing(self):
        self.assertEqual(check({"tasks/main.yml": "# - include_tasks: utils/x.yml\n"}), ([], []))
