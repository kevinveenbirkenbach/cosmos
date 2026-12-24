import dataclasses
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
ROLE = "web-app-cst-cosmos"
ROLE_PATH = f"roles/{ROLE}"
SOURCE = ROOT / "ansible" / ROLE_PATH


class BrokenCheckout(Exception):
    pass


@dataclasses.dataclass(frozen=True)
class Finding:
    file: str
    line: int
    text: str

    def __str__(self):
        """
        Returns:
            The finding as one line, its file as the path in the cosmos
            repository; a file or line that is not known is left out.
        """
        place = f"ansible/{ROLE_PATH}/{self.file}" if self.file else f"ansible/{ROLE_PATH}"
        return f"{place}:{self.line}: {self.text}" if self.line else f"{place}: {self.text}"


@dataclasses.dataclass(frozen=True)
class Result:
    rejected: list
    unchecked: list


def merged(results):
    """
    Args:
        results: Any number of Results.

    Returns:
        One Result with the findings of all of them in their order.
    """
    results = list(results)
    return Result([item for result in results for item in result.rejected], [item for result in results for item in result.unchecked])
