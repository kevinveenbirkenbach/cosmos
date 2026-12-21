import argparse
import json
import re
from collections import Counter

from tools.credits import ROOT, figure_licence, fill, load, pins

LIBRARY = ROOT / "ansible/roles/web-app-cst-cosmos/files"
UPSTREAM = LIBRARY / "javascript/upstream"
NOTICE = ROOT / "NOTICE.md"
MODULE = UPSTREAM / "credits.js"
FIGURES = UPSTREAM / "constellations.js"
HORIZON = UPSTREAM / "horizon.js"
LICENCE_LINE = re.compile(r"^export const LICENCE = .*;$", re.MULTILINE)
NOTICES_START = "const ELEVATION_NOTICES = ["
NOTICES_END = "];"
TERRAIN = "terrain"
EXPORTED = ["id", "role", "name", "people", "url", "licence", "licenceUrl", "layers"]
THANKS = ["id", "name", "people", "for", "url"]
WIDTH = 78
CRAWL_WIDTH = 72
CRAWL_START = 40
TOKEN = re.compile(r"(?:`[^`]*`|  (?=\S)|[^\s`])+")
BLOCK_MARKER = re.compile(r"[-+*]|[#>].*|\d+[.)]")


def wrap(text, first, rest):
    """
    Args:
        text: One paragraph or bullet of Markdown.
        first: The prefix of its first line.
        rest: The prefix of every further line.

    Returns:
        Its lines, at most WIDTH columns where no single word is longer, broken
        only between words, never inside a code span or a URL, and never so
        that a line starts with a list, quote or heading marker.
    """
    lines, words, prefix = [], [], first
    for word in TOKEN.findall(text):
        if words and len(prefix + " ".join([*words, word])) > WIDTH:
            carried = [words.pop()] if BLOCK_MARKER.fullmatch(word) and len(words) > 1 else []
            lines.append(prefix + " ".join(words))
            prefix, words = rest, carried
        words.append(word)
    lines.append(prefix + " ".join(words))
    return lines


def crawl_block(crawl):
    """
    Args:
        crawl: The crawl of the source.

    Returns:
        The lines of the opening text block: line n of the paragraphs, counted
        from 0 with the empty lines between them, at most CRAWL_START + n and
        never more than CRAWL_WIDTH columns wide, every line centred on CRAWL_WIDTH.
    """
    body = []
    for index, paragraph in enumerate(crawl["paragraphs"]):
        if index:
            body.append("")
        words = []
        for word in paragraph.split():
            if words and len(" ".join([*words, word])) > min(CRAWL_START + len(body), CRAWL_WIDTH):
                body.append(" ".join(words))
                words = []
            words.append(word)
        body.append(" ".join(words))
    lines = [crawl["line"], "", crawl["episode"], crawl["heading"], "", *body]
    return [" " * ((CRAWL_WIDTH - len(line)) // 2) + line if line else "" for line in lines]


def pinned_file(pin):
    """
    Args:
        pin: One value of what pins returns.

    Returns:
        The text of the Pinned file bullet.
    """
    if "repository" in pin:
        return f"<{pin['repository']}>, ref `{pin['ref']}`, commit `{pin['commit']}` (SHA-256 `{pin['sha256']}`), recorded in `{pin['file']}`"
    return f"<{pin['url']}> (SHA-256 `{pin['sha256']}`)"


def section(entry, pinned, notices):
    """
    Args:
        entry: One filled entry of the source.
        pinned: What pins returns.
        notices: The elevation notices of the pinned horizon copy.

    Returns:
        The lines of its NOTICE.md section.
    """
    bullets = [("Name", entry["citation"] if "citation" in entry else entry["name"]), ("People", entry["people"])]
    if "pin" in entry:
        bullets.append(("Pinned file", pinned_file(pinned[entry["pin"]])))
    bullets += [("URL", f"<{entry['url']}>"), ("Licence", entry["licence"])]
    if "licenceUrl" in entry:
        bullets.append(("Licence URL", f"<{entry['licenceUrl']}>"))
    lines = ["", f"## {entry['role']}: {entry['name']}", ""]
    for label, value in bullets:
        lines += wrap(f"**{label}**: {value}", "- ", "  ")
    for line in entry.get("notice", []):
        lines += wrap(line, "- ", "  ")
    if entry["id"] == TERRAIN:
        lines.append("- **Notices**:")
        for notice in notices:
            lines += wrap(notice, "  - ", "    ")
    if "text" in entry:
        lines += ["", "```text", *entry["text"], "```"]
    return lines


def notice_file(source, pinned, notices):
    """
    Args:
        source: The filled source.
        pinned: What pins returns.
        notices: The elevation notices of the pinned horizon copy.

    Returns:
        The content of NOTICE.md.
    """
    lines = ["# Notice", "", "```text", *crawl_block(source["crawl"]), "```", "", "Everything below this line is meant literally."]
    for paragraph in source["preamble"]:
        lines += ["", *wrap(paragraph, "", "")]
    for entry in source["entries"]:
        lines += section(entry, pinned, notices)
    lines += ["", "## With thanks", ""]
    for item in source["thanks"]:
        lines += wrap(f"{item['people']}: {item['name']}, {item['for']} (<{item['url']}>).", "- ", "  ")
    return "\n".join(lines) + "\n"


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def credits_module(source, notices, header):
    """
    Args:
        source: The filled source.
        notices: The elevation notices of the pinned horizon copy.
        header: The first line of upstream/data.js.

    Returns:
        The content of upstream/credits.js.
    """
    entries = []
    for entry in source["entries"]:
        exported = {key: entry[key] for key in EXPORTED if key in entry}
        if entry["id"] == TERRAIN:
            exported["notices"] = notices
        entries.append(exported)
    thanks = [{key: item[key] for key in THANKS} for item in source["thanks"]]
    exports = [("NOTICE_URL", source["notice"]), ("AUTHOR", source["author"]), ("CRAWL", source["crawl"]), ("CREDITS", entries), ("THANKS", thanks)]
    return header + "\n" + "".join(f"export const {name} = {compact(value)};\n" for name, value in exports)


def elevation_notices():
    """
    Returns:
        The strings between `const ELEVATION_NOTICES = [` and `];` of the pinned horizon copy.
    """
    lines = HORIZON.read_text(encoding="utf-8").splitlines()
    if NOTICES_START not in lines:
        raise SystemExit(f"{HORIZON.relative_to(ROOT)}: no line {NOTICES_START!r}")
    start = lines.index(NOTICES_START) + 1
    end = lines.index(NOTICES_END, start)
    return [json.loads(line.strip().removesuffix(",")) for line in lines[start:end]]


def repeated_ids(source):
    """
    Args:
        source: The parsed source.

    Returns:
        One line per id that entries and thanks use more than once.
    """
    ids = Counter(item["id"] for item in [*source["entries"], *source["thanks"]])
    return [f"{name}: id repeats" for name, count in ids.items() if count > 1]


def pin_problems(source, pinned):
    """
    Args:
        source: The parsed source.
        pinned: What pins returns.

    Returns:
        One line per unknown pin, pin named by several entries and pin named by none.
    """
    named = Counter(entry["pin"] for entry in source["entries"] if "pin" in entry)
    unknown = [f"{name}: unknown pin" for name in named if name not in pinned]
    repeated = [f"{name}: pin named by {count} entries" for name, count in named.items() if count > 1 and name in pinned]
    unnamed = [f"{name}: pin named by no entry" for name in pinned if name not in named]
    return unknown + repeated + unnamed


def file_problems(source, modules):
    """
    Args:
        source: The parsed source.
        modules: The parsed modules.json.

    Returns:
        One line per files value outside modules.json and per upstream module no entry credits.
    """
    sources = {module["src"] for module in modules}
    files = {file for entry in source["entries"] for file in entry.get("files", [])}
    upstream = {src for src in sources if src.startswith("upstream/") and src.endswith(".js")} - {"upstream/credits.js"}
    outside = [f"{file}: no src of modules.json" for file in sorted(files - sources)]
    return outside + [f"{src}: module credited by no entry" for src in sorted(upstream - files)]


def problems(source, pinned, modules):
    """
    Args:
        source: The parsed source.
        pinned: What pins returns.
        modules: The parsed modules.json.

    Returns:
        One line per repeated id, unknown or uncredited pin, pin credited
        twice, files value outside modules.json and uncredited upstream module.
    """
    return repeated_ids(source) + pin_problems(source, pinned) + file_problems(source, modules)


def outputs(source, pinned):
    """
    Args:
        source: The parsed source.
        pinned: What pins returns.

    Returns:
        Each generated file with its content.
    """
    filled = fill(source, source, pinned)
    notices = elevation_notices()
    header = (UPSTREAM / "data.js").read_text(encoding="utf-8").split("\n", 1)[0]
    line = f"export const LICENCE = {json.dumps(figure_licence(source), separators=(',', ':'))};"
    figures, count = LICENCE_LINE.subn(lambda _match: line, FIGURES.read_text(encoding="utf-8"))
    if count != 1:
        raise SystemExit(f"{FIGURES.relative_to(ROOT)}: {count} LICENCE lines, expected 1")
    return {NOTICE: notice_file(filled, pinned, notices), MODULE: credits_module(filled, notices, header), FIGURES: figures}


def main():
    parser = argparse.ArgumentParser(description="Write NOTICE.md, upstream/credits.js and the LICENCE line of upstream/constellations.js from tools/credits/sources.json.")
    parser.add_argument("--check", action="store_true", help="write nothing; exit 1 naming every file that would change and every credit missing")
    check = parser.parse_args().check
    source = load()
    pinned = pins()
    found = problems(source, pinned, json.loads((LIBRARY / "modules.json").read_text(encoding="utf-8")))
    if found:
        raise SystemExit("\n".join(found))
    changed = {path: text for path, text in outputs(source, pinned).items() if not path.exists() or path.read_text(encoding="utf-8") != text}
    if check:
        if changed:
            raise SystemExit("\n".join(f"{path.relative_to(ROOT)}: would change" for path in changed))
        return
    for path, text in changed.items():
        path.write_text(text, encoding="utf-8")
        print(f"{path.relative_to(ROOT)}: written")


if __name__ == "__main__":
    main()
