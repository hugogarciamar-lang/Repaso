from pathlib import Path

import pytest

SAMPLE = Path(__file__).resolve().parents[2] / "samples" / "sample_run"


@pytest.fixture(scope="session")
def sample_dir() -> Path:
    return SAMPLE
