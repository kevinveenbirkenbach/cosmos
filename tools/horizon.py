import argparse
import hashlib
import json
import pathlib
import re
import urllib.request

REPOSITORY = "kevinveenbirkenbach/horizon"
TOOLS = pathlib.Path(__file__).resolve().parent
COPY = TOOLS.parent / "ansible/roles/web-app-cst-cosmos/files/javascript/upstream/horizon.js"
LOCK = TOOLS / "horizon.lock.json"
REF = re.compile(r"^(v\d+\.\d+\.\d+|[0-9a-f]{7,40})$")
COMMIT = re.compile(r"^[0-9a-f]{40}$")
HEADER = f"// nocheck: mirrored-unit-test - vendored copy of {REPOSITORY} horizon.mjs, unit-tested there\n".encode()
HTTPS_ONLY = urllib.request.OpenerDirector()
for handler in (urllib.request.ProxyHandler(), urllib.request.HTTPSHandler(), urllib.request.UnknownHandler(), urllib.request.HTTPDefaultErrorHandler(), urllib.request.HTTPErrorProcessor()):
    HTTPS_ONLY.add_handler(handler)


def get(url):
    with HTTPS_ONLY.open(url, timeout=60) as response:
        return response.read()


def main():
    parser = argparse.ArgumentParser(description="Copy horizon.mjs of a horizon tag or commit into the role and record it in tools/horizon.lock.json.")
    parser.add_argument("ref", help="horizon release tag (vX.Y.Z) or commit")
    ref = parser.parse_args().ref
    if not REF.match(ref):
        raise SystemExit(f"{ref!r} is neither a vX.Y.Z tag nor a commit")
    commit = json.loads(get(f"https://api.github.com/repos/{REPOSITORY}/commits/{ref}"))["sha"]
    if not COMMIT.match(commit):
        raise SystemExit(f"GitHub answered {commit!r} for {ref}, not a commit")
    body = get(f"https://raw.githubusercontent.com/{REPOSITORY}/{commit}/horizon.mjs")
    COPY.write_bytes(HEADER + body)
    lock = {"repository": f"https://github.com/{REPOSITORY}", "ref": ref, "commit": commit, "sha256": hashlib.sha256(body).hexdigest()}
    LOCK.write_text(json.dumps(lock, indent=2) + "\n", encoding="utf-8")
    print(f"horizon {ref} = {commit}, sha256 {lock['sha256']}")


if __name__ == "__main__":
    main()
