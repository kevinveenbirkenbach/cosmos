import dataclasses
import re
import xml.etree.ElementTree as ET

from tools.core import ROLE, ROLE_PATH, BrokenCheckout, Finding

NAMED = re.compile(rf"(?:(?<![\w-])|(?<=\\n)){re.escape(ROLE)}(?![\w-])")
OPENS = re.compile(rf"\W*(?:\[[^\]]*\]\s*)?[\w./-]*{re.escape(ROLE)}(?![\w-])")
WORD = re.compile(r"[^\s:'\"`,;()\[\]]+")
CONTINUES = re.compile(r"[\w/-]|\.\w")
LINE = re.compile(r"['\"`]?(?::(\d+)|[:,]? \(?line (\d+))")
DETAIL = re.compile(r"\W*(?:line |L)(\d+)\b\W*(.*)")
RAISED = re.compile(r"(?:^E(?: .*)?(?:\n|\Z))+", re.MULTILINE)
JUDGED = re.compile(r"E\s+(?:AssertionError\b|assert\b|Failed:|FileNotFoundError\b.*\blocale\b)")
SUMMARY = "short test summary info"
FAILED = re.compile(r"^(?:SUBFAILED(?P<parameters>.*?)|FAILED|ERROR) (?P<path>\S+)\.py(?P<names>(?:::\w+)*)(?= - |$)", re.MULTILINE)
WIDTH = 300


@dataclasses.dataclass(frozen=True)
class Problem:
    lint: str
    test: str
    text: str
    subtest: str
    finished: bool


@dataclasses.dataclass(frozen=True)
class Verdict:
    rejected: list
    about_core: int
    ran: int
    skipped: list
    unfinished: list


def lint_of(case):
    """
    Args:
        case: One testcase element of the report.

    Returns:
        The path of the lint file, or its dotted name when it holds no module.
    """
    dotted = case.get("classname") if case.get("classname") else case.get("name")
    parts = dotted.split(".")
    modules = [index for index, part in enumerate(parts) if part.startswith("test_")]
    return "/".join(parts[: modules[0] + 1]) + ".py" if modules else dotted


def groups(lines):
    """
    Args:
        lines: The message lines of one failure.

    Returns:
        One list per line that names the role, the line first, then the
        deeper lines below it that belong to it.
    """
    found, depth = [], None
    for line in lines:
        indent = len(line) - len(line.lstrip())
        deeper = depth is not None and indent > depth
        if NAMED.search(line) and (OPENS.match(line) or not deeper):
            found.append([line.strip()])
            depth = indent
        elif deeper and line.strip():
            found[-1].append(line.strip())
        else:
            depth = None
    return found


def place(line, files):
    """
    Args:
        line: A line that names the role.
        files: The files of the role, relative to it.

    Returns:
        The file it names, empty for none, the line number, 0 for none, and
        the text behind them.
    """
    _, path, rest = line.partition(f"{ROLE_PATH}/")
    if not path:
        return "", 0, NAMED.split(line, maxsplit=1)[1]
    word = WORD.match(rest)
    known = [name for name in files if rest.startswith(name) and not CONTINUES.match(rest[len(name) :])]
    file = max(known, key=len, default=word.group(0) if word else "")
    number = LINE.match(rest[len(file) :])
    rest = rest[len(file) + (number.end() if number else 0) :]
    return file, int(number.group(1) or number.group(2)) if number else 0, rest


def entries(line, details, problem, files):
    """
    Args:
        line: A line that names the role.
        details: The deeper lines below it.
        problem: The Problem the lines come from.
        files: The files of the role, relative to it.

    Returns:
        One Finding, or one per detail that starts with a line number.
    """
    file, number, rest = place(line, files)
    numbered = [] if number else [match for match in map(DETAIL.fullmatch, details) if match]
    if numbered:
        return [Finding(file, int(match.group(1)), f"{match.group(2)} ({problem.lint})") for match in numbered]
    message = "; ".join([rest.strip(" :'\"`,"), *details]).strip("; ")[:WIDTH]
    return [Finding(file, number, f"{message if message else problem.test} ({problem.lint})")]


def findings(problem, files):
    """
    Args:
        problem: One failure of the report.
        files: The files of the role, relative to it.

    Returns:
        One Finding per place of the role the failure names, read from the
        lines below its first one, else from that one, else from the
        parameters of the subtest that failed.
    """
    marked = [line[1:] for line in problem.text.splitlines() if line.startswith("E ")]
    lines = marked if marked else problem.text.splitlines()
    below = groups(lines[1:])
    found = [item for line, *details in (below if below else groups(lines[:1])) for item in entries(line, details, problem, files)]
    if not found and NAMED.search(problem.subtest):
        file, number, _ = place(problem.subtest, files)
        found = [Finding(file, number, f"{lines[0].strip()[:WIDTH]} ({problem.lint})")]
    return list(dict.fromkeys(found))


def subtests(log):
    """
    Args:
        log: The path of pytest's output.

    Returns:
        The number of failures its summary lists, and for every test with
        failed subtests their parameters in order, which the JUnit report
        leaves out.
    """
    _, found, summary = log.read_text(encoding="utf-8", errors="replace").rpartition(SUMMARY)
    lines, named = list(FAILED.finditer(summary)) if found else [], {}
    for line in (line for line in lines if line["parameters"] is not None):
        named.setdefault(f"{line['path']}{line['names']}".replace("::", ".").replace("/", "."), []).append(line["parameters"])
    return len(lines), named


def judged(text):
    """
    Args:
        text: The traceback of one failure.

    Returns:
        Whether the exception that ended the test is a failed assertion or a
        missing file of locale/.
    """
    raised = RAISED.findall(text)
    return bool(raised and JUDGED.match(raised[-1]))


def problems(cases, log):
    """
    Args:
        cases: The testcase elements of the report.
        log: The path of pytest's output of the same run.

    Returns:
        A Problem for every failure and error.

    Raises:
        BrokenCheckout: The log lists another number of failures.
    """
    listed, named = subtests(log)
    found = []
    for case in cases:
        items = [item for item in case if item.tag in ("failure", "error")]
        parameters = named.get(f"{case.get('classname')}.{case.get('name')}", [])
        for item, subtest in zip(items, [*parameters, *[""] * len(items)], strict=False):
            text = item.text if item.text else item.attrib["message"]
            found.append(Problem(lint_of(case), case.get("name"), text, subtest, item.tag == "failure" and judged(text)))
    if len(found) != listed:
        raise BrokenCheckout(f"{log}: lists {listed} failures, the report {len(found)}")
    return found


def testcases(report):
    """
    Args:
        report: The path of the JUnit report.

    Returns:
        Its testcase elements, one line with lint and reason for everything
        that was skipped, and the number of tests without a skip.

    Raises:
        BrokenCheckout: The report cannot be read, or no test ran.
    """
    try:
        cases = list(ET.parse(report).iter("testcase"))
    except ET.ParseError as problem:
        raise BrokenCheckout(f"{report}: {problem}") from problem
    skipped = [f"{lint_of(case)}: {item.get('message')}" for case in cases for item in case.iter("skipped")]
    ran = sum(case.find("skipped") is None for case in cases)
    if not ran:
        raise BrokenCheckout(f"{report}: no lint ran")
    return cases, skipped, ran


def judge(report, log, files):
    """
    Args:
        report: The path of the JUnit report.
        log: The path of pytest's output of the same run.
        files: The files of the role, relative to it.

    Returns:
        A Verdict: the findings about the role, the number of failures about
        core itself, the number of tests that ran, the lints that were
        skipped, and those that did not load or finish.

    Raises:
        BrokenCheckout: The report cannot be read, does not fit the log, or
            no test ran.
    """
    cases, skipped, ran = testcases(report)
    named = [(problem, findings(problem, files)) for problem in problems(cases, log)]
    about_core = [problem for problem, found in named if not found]
    unfinished = [problem.lint for problem in about_core if not problem.finished]
    return Verdict(
        rejected=[item for _, found in named for item in found],
        about_core=len(about_core) - len(unfinished),
        ran=ran,
        skipped=skipped,
        unfinished=list(dict.fromkeys(unfinished)),
    )
