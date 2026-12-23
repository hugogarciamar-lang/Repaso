"""`replay open` and `replay reindex`, and the index they keep."""

import shutil
from pathlib import Path

import pytest

from replay.cli import main
from replay.models import Label
from replay.store import append_edit, list_runs


@pytest.fixture
def index(tmp_path: Path) -> Path:
    return tmp_path / "index.sqlite"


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


def test_open_checks_the_sample_indexes_it_and_prints_a_summary(sample_dir, index, capsys):
    assert main(["--index", str(index), "open", str(sample_dir)]) == 0
    out = capsys.readouterr().out
    assert "318 steps, 41 min" in out
    assert "Checks: 2 of 3 passed" in out
    [row] = list_runs(index)
    assert (row["id"], row["step_count"], row["duration_ms"]) == ("sample_run", 318, 2_460_000)


def test_open_refuses_a_folder_that_isnt_a_run(tmp_path, index, capsys):
    assert main(["--index", str(index), "open", str(tmp_path)]) == 1
    assert "Choose a folder that contains run.json" in capsys.readouterr().err
    assert list_runs(index) == []


def test_open_refuses_a_run_with_missing_screenshots(run_copy, index, capsys):
    shutil.rmtree(run_copy / "blobs")
    assert main(["--index", str(index), "open", str(run_copy)]) == 1
    assert "missing from blobs/" in capsys.readouterr().err


def test_the_index_can_be_thrown_away_and_rebuilt(run_copy, index):
    main(["--index", str(index), "open", str(run_copy)])
    append_edit(run_copy, Label(id="a", step="step-218", at="2026-12-23T10:00:00Z",
                                author="hugo", verdict="wrong", critical=True))
    index.unlink()
    assert main(["--index", str(index), "reindex", "--runs", str(run_copy.parent)]) == 0
    [row] = list_runs(index)
    assert (row["edit_count"], row["critical_step"]) == (1, "step-218")


def test_reindex_drops_runs_whose_folder_is_gone(run_copy, index):
    main(["--index", str(index), "open", str(run_copy)])
    shutil.rmtree(run_copy)
    assert main(["--index", str(index), "reindex", "--runs", str(run_copy.parent)]) == 0
    assert list_runs(index) == []
