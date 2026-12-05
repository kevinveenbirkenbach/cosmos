import argparse
import hashlib
import pathlib
import re

SPECIFIER = re.compile(r'(from |import\()"\./((?:[a-z]+/)?[a-z]+\.js)(?:\?v=[0-9a-f]+)?"')
ROUNDS = 32


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()[:12]


def pin(directory):
    modules = sorted([*directory.rglob("*.js"), *directory.rglob("*.mjs")])
    for _ in range(ROUNDS):
        changed = False
        for module in modules:
            text = module.read_text(encoding="utf-8")
            pinned = SPECIFIER.sub(lambda match: f'{match.group(1)}"./{match.group(2)}?v={digest(module.parent / match.group(2))}"', text)
            if pinned != text:
                module.write_text(pinned, encoding="utf-8")
                changed = True
        if not changed:
            return
    raise SystemExit(f"{directory}: imports did not settle after {ROUNDS} rounds; the modules import each other in a cycle")


def main():
    parser = argparse.ArgumentParser(description="Pin every sibling import of the cosmos library to the content hash of its target, so a release never pairs a new module with a cached old one.")
    parser.add_argument("library", type=pathlib.Path, help="directory holding cosmos.mjs and its sibling modules")
    pin(parser.parse_args().library)


if __name__ == "__main__":
    main()
