import shutil
from pathlib import Path

import pytest

SAMPLE = Path(__file__).resolve().parents[2] / "samples" / "sample_run"


@pytest.fixture(scope="session")
def sample_dir() -> Path:
    return SAMPLE


@pytest.fixture
def run_copy(sample_dir: Path, tmp_path: Path) -> Path:
    """A full copy of the sample, blobs included, that tests may change.

    Only file contents are copied. OneDrive marks synced folders read-only, and
    copying that mark would stop the test from deleting its own copy.
    """
    target = tmp_path / "runs" / "sample_run"
    for src in sample_dir.rglob("*"):
        if src.is_file():
            dst = target / src.relative_to(sample_dir)
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dst)
    return target
