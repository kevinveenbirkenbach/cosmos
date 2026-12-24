import re

RENDERED = ("defaults", "handlers", "meta", "tasks", "templates", "vars")
TEMPLATES = "templates"
YAML = (".yaml", ".yml")
HIDDEN = re.compile(r"\{#.*?#\}|\{%[-+]?\s*raw\s*[-+]?%\}.*?\{%[-+]?\s*endraw\s*[-+]?%\}", re.DOTALL)
COMMENT = re.compile(r"""("(?:\\.|[^"\\])*"|'(?:''|[^'])*')|(?:^|(?<=\s))#.*""")
PREFIX = re.compile(r"\s*(?:- +)*")
BLOCK = re.compile(r"(?:^|[\s:])[|>][-+\d]*\s*$")
OPENER = re.compile(r"\{\{|\{%")
PIECE = re.compile(r"""'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|%\}|\{|\}""", re.DOTALL)


def blank(text):
    return re.sub(r"[^\n]", " ", text)


def without_comments(text):
    """
    Args:
        text: The text of a YAML file.

    Returns:
        The text with its comments blanked out; a number sign in a string or
        in a block of text is none.
    """
    found, depth = [], None
    for line in text.split("\n"):
        column = PREFIX.match(line).end()
        if depth is not None and (not line.strip() or len(line) - len(line.lstrip()) > depth):
            found.append(line)
            continue
        code = COMMENT.sub(lambda match: match.group(0) if match.group(1) else blank(match.group(0)), line)
        starts_with_block = code[column : column + 1] in ("|", ">")
        depth = (code.rfind("-", 0, column) if starts_with_block else column) if BLOCK.search(code) else None
        found.append(code)
    return "\n".join(found)


def read(role, path):
    """
    Args:
        role: The directory of the role.
        path: A file in it that Ansible renders.

    Returns:
        Its text with Jinja comments, raw blocks and, outside the templates,
        YAML comments blanked out, every other character at its line and
        column.
    """
    text = path.read_text(encoding="utf-8", errors="replace")
    if path.suffix in YAML and path.relative_to(role).parts[0] != TEMPLATES:
        text = without_comments(text)
    return HIDDEN.sub(lambda match: blank(match.group(0)), text)


def closing(text, start):
    """
    Args:
        text: The text of a template.
        start: The position where a Jinja expression or statement opens.

    Returns:
        The position behind its end, the end of the text when it never ends.
    """
    depth = 0
    for match in PIECE.finditer(text, start + 2):
        piece = match.group(0)
        if piece == "{":
            depth += 1
        elif piece == "}" and depth:
            depth -= 1
        elif piece == "%}" or text.startswith("}}", match.start()):
            return match.start() + 2
    return len(text)


def only_jinja(text):
    """
    Args:
        text: The text of a template.

    Returns:
        The text with everything outside its Jinja expressions and
        statements blanked out.
    """
    found, position = [], 0
    while opener := OPENER.search(text, position):
        end = closing(text, opener.start())
        found += [blank(text[position : opener.start()]), text[opener.start() : end]]
        position = end
    return "".join([*found, blank(text[position:])])


def rendered(role):
    """
    Args:
        role: The directory of the role.

    Returns:
        Every file of the folders Ansible renders, sorted.
    """
    return sorted(path for folder in RENDERED for path in (role / folder).rglob("*") if path.is_file())


def line_of(text, position):
    return text.count("\n", 0, position) + 1
