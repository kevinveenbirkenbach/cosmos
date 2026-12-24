import dataclasses
import re

from tools.core import Finding, Result, merged
from tools.core.source import YAML, line_of, read, rendered

STATEMENT = re.compile(r"\{%[-+]?\s*(include|import|from|extends)\b(.*?)[-+]?%\}", re.DOTALL)
LITERAL = re.compile(r"""\s*(['"])([^'"]+)\1\s*(?:(?:as|import|with\s+context|without\s+context)\b.*)?""", re.DOTALL)
TASK = re.compile(r"^(\s*(?:- +)?)(?:ansible\.(?:builtin|legacy)\.)?(include_tasks|import_tasks|include_role|import_role):(.*)$")
OTHER_FORM = re.compile(r"""\b(?:include|import)_(?:tasks|role)\b["']?\s*:|\baction["']?\s*:.*\b(?:include|import)_(?:tasks|role)\b""")
ABSOLUTE = re.compile(r"""(["'])\{\{\s*lookup\(\s*(\\?["'])path_absolute\2\s*,\s*(\\?["'])(?P<path>[^"'{}\\]+)\3\s*\)\s*\}\}\1""")
IN_CORE = re.compile(r"""(["'])\{\{\s*playbook_dir\s*\}\}/(?P<path>[^"'{}]+)\1""")
IN_ROLE = re.compile(r"""(["'])\{\{\s*role_path\s*\}\}/(?P<path>[^"'{}]+)\1""")
ARGUMENT = re.compile(r"^(\s*)([a-z_]+):(.*)$")
QUOTED = re.compile(r"""(['"])(.*)\1\s*(?:#.*)?""")
PLAIN = re.compile(r"[^\s'\"{}\[\]&*|>#=][^{}=]*?(?=\s+#|\s*$)")
ROLE_FOLDERS = {"tasks_from": "tasks", "vars_from": "vars", "defaults_from": "defaults", "handlers_from": "handlers"}
EXTENSIONS = ("", ".yml", ".yaml", ".json")
WITH_FOLDERS = ("vars_from", "defaults_from")
TASK_FOLDERS = ("handlers", "tasks")


@dataclasses.dataclass(frozen=True)
class Task:
    line: int
    module: str
    value: str
    given: dict


def scalar(value):
    """
    Args:
        value: What stands behind the colon of a YAML key.

    Returns:
        The one literal string it holds, or None when it is empty, built from
        variables or written in a form this reader does not know.
    """
    value = value.strip()
    match = QUOTED.fullmatch(value)
    if match:
        return None if "{{" in match.group(2) or "{%" in match.group(2) else match.group(2)
    match = PLAIN.match(value)
    return match.group(0) if match else None


def arguments(lines, start, column):
    """
    Args:
        lines: The lines of a task file.
        start: The index of the first line behind the module's key.
        column: The column of the module's key.

    Returns:
        The arguments written as a block below the key, name to a pair of the
        raw value and the line number.
    """
    found, depth = {}, None
    for index in range(start, len(lines)):
        line = lines[index]
        if not line.strip():
            continue
        indent = len(line) - len(line.lstrip())
        if indent <= column:
            break
        depth = indent if depth is None else depth
        match = ARGUMENT.match(line)
        if match and indent == depth:
            found[match.group(2)] = (match.group(3), index + 1)
    return found


def tasks(role, path):
    """
    Args:
        role: The directory of the role.
        path: One YAML file with tasks or handlers.

    Returns:
        A Task for every include or import of a task file or a role; its
        value is empty when its arguments stand in a block below it.
    """
    lines, found = read(role, path).splitlines(), []
    for index, line in enumerate(lines):
        match = TASK.match(line)
        if match:
            prefix, module, value = match.groups()
            found.append(Task(index + 1, module, value.strip(), {} if value.strip() else arguments(lines, index + 1, len(prefix))))
    return found


def check_source(core, file, name, key, task):
    """
    Args:
        core: The core checkout.
        file: The task file, relative to the role.
        name: The role the task includes.
        key: One of its *_from arguments.
        task: The include_role or import_role.

    Returns:
        A Result for the file of that role the argument names.
    """
    value, line = task.given[key]
    source = scalar(value)
    if source is None:
        return Result([], [Finding(file, line, f"{key} {value.strip()} of role {name}")])
    target = f"roles/{name}/{ROLE_FOLDERS[key]}/{source}"
    found = any((core / f"{target}{extension}").is_file() for extension in EXTENSIONS) or (key in WITH_FOLDERS and (core / target).is_dir())
    return Result([] if found else [Finding(file, line, f"core has no file {target}")], [])


def check_role(core, file, task):
    """
    Args:
        core: The core checkout.
        file: The task file, relative to the role.
        task: An include_role or import_role.

    Returns:
        A Result for the role it names and for the files of its *_from
        arguments.
    """
    labels = [task.given[key] for key in ("name", "role") if key in task.given]
    value, line = labels[0] if labels else (task.value, task.line)
    name = scalar(value) if labels else None
    if name is None or "." in name:
        return Result([], [Finding(file, line, f"{task.module}: {value.strip()}")])
    if not (core / "roles" / name).is_dir():
        return Result([Finding(file, line, f"core has no role {name}")], [])
    return merged(check_source(core, file, name, key, task) for key in ROLE_FOLDERS if key in task.given)


def located(core, role, path, value):
    """
    Args:
        core: The core checkout.
        role: The directory of the role.
        path: The file with the task.
        value: The raw path of a task file.

    Returns:
        The path as a literal, None when it is built from variables, and the
        folders Ansible looks for it in.
    """
    for pattern, folder in ((ABSOLUTE, core), (IN_CORE, core), (IN_ROLE, role)):
        match = pattern.fullmatch(value.strip())
        if match:
            return match.group("path"), (folder,)
    return scalar(value), (path.parent, *(role / name for name in TASK_FOLDERS), core / "tasks", role, core)


def check_file(core, role, path, task):
    """
    Args:
        core: The core checkout.
        role: The directory of the role.
        path: The task file.
        task: An include_tasks or import_tasks in it.

    Returns:
        A Result for the task file it names.
    """
    file = path.relative_to(role).as_posix()
    value, line = task.given["file"] if "file" in task.given else (task.value, task.line)
    target, folders = located(core, role, path, value)
    if target is None:
        return Result([], [Finding(file, line, f"{task.module}: {value.strip()}")])
    found = any((folder / target).is_file() for folder in folders)
    return Result([] if found else [Finding(file, line, f"core has no task file {target}")], [])


def check_tasks(core, role, path):
    """
    Args:
        core: The core checkout.
        role: The directory of the role.
        path: One YAML file with tasks or handlers.

    Returns:
        A Result over every include and import of a task file or a role; one
        in a form this reader does not know is not checked.
    """
    file = path.relative_to(role).as_posix()
    lines = enumerate(read(role, path).splitlines(), 1)
    unknown = [Finding(file, number, line.strip()) for number, line in lines if OTHER_FORM.search(line) and not TASK.match(line)]
    return merged([Result([], unknown), *(check_role(core, file, task) if task.module.endswith("_role") else check_file(core, role, path, task) for task in tasks(role, path))])


def check_jinja(core, role, path):
    """
    Args:
        core: The core checkout.
        role: The directory of the role.
        path: One file Ansible renders.

    Returns:
        A Result over every include, import, from and extends statement.
    """
    file, text, rejected, unchecked = path.relative_to(role).as_posix(), read(role, path), [], []
    for match in STATEMENT.finditer(text):
        line, literal = line_of(text, match.start()), LITERAL.fullmatch(match.group(2))
        in_core = literal and literal.group(2).startswith("roles/")
        folders = (core,) if in_core else (path.parent, role / "templates")
        if literal and any((folder / literal.group(2)).is_file() for folder in folders):
            continue
        if in_core:
            rejected.append(Finding(file, line, f"core has no file {literal.group(2)}"))
        else:
            unchecked.append(Finding(file, line, f"{match.group(1)} {' '.join(match.group(2).split())}"))
    return Result(rejected, unchecked)


def check(core, role):
    """
    Args:
        core: The core checkout.
        role: The directory of the role.

    Returns:
        A Result over every core file the role names.
    """
    task_files = sorted(path for folder in TASK_FOLDERS for path in (role / folder).rglob("*") if path.suffix in YAML)
    return merged([*(check_jinja(core, role, path) for path in rendered(role)), *(check_tasks(core, role, path) for path in task_files)])
