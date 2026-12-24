import contextlib
import pathlib
import tempfile


@contextlib.contextmanager
def tree(files):
    """
    Args:
        files: Relative path to text of every file to create.

    Returns:
        A context that holds the path of a temporary folder with these files.
    """
    with tempfile.TemporaryDirectory() as folder:
        root = pathlib.Path(folder)
        for name, text in files.items():
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")
        yield root


def places(findings):
    return [(finding.file, finding.line) for finding in findings]
