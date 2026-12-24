import re

from tools.core import Finding, Result
from tools.core.source import TEMPLATES, line_of, only_jinja, read, rendered

CALL = re.compile(r"""(?<![\w.])(?:lookup|query|q)[ \t]*\(\s*(?:(''|\\?['"])([^'"\\]*)\1(?=\s*[,)]))?""")
PLUGINS = "plugins/lookup"
ROLE_PLUGINS = "lookup_plugins"


def check(core, role):
    """
    Args:
        core: The core checkout.
        role: The directory of the role.

    Returns:
        A Result over every lookup, query and q call whose name has no dot.
    """
    rejected, unchecked = [], []
    for path in rendered(role):
        file, text = path.relative_to(role).as_posix(), read(role, path)
        text = only_jinja(text) if file.startswith(f"{TEMPLATES}/") else text
        for match in CALL.finditer(text):
            name, line = match.group(2), line_of(text, match.start())
            if name is None:
                call = text[match.start() :].split("\n", 1)[0]
                unchecked.append(Finding(file, line, f"lookup name of {call.strip()}"))
            elif "." in name or any((folder / f"{name}.py").is_file() for folder in (core / PLUGINS, role / ROLE_PLUGINS)):
                continue
            elif owners := sorted(core.glob(f"roles/*/{ROLE_PLUGINS}/{name}.py")):
                unchecked.append(Finding(file, line, f"lookup {name} works only after core loaded the role {owners[0].parts[-3]}"))
            else:
                rejected.append(Finding(file, line, f"no lookup plugin {name} in core; a lookup of Ansible itself is written with its dotted name here"))
    return Result(rejected, unchecked)
