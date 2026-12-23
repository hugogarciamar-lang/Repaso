"""Rules the types can't express: folding edits, undo, one critical step, write-once steps."""

import hashlib
import shutil
from pathlib import Path

import pytest
from pydantic import TypeAdapter

from replay.models import Action, Correction, Edit, Label, Reasoning, Remove
from replay.store import (
    EditRefused,
    State,
    append_edit,
    fold,
    load_edits,
    load_run,
    load_steps,
    undo,
)

EDITS = TypeAdapter(Edit)
AT = "2026-12-23T10:00:00Z"


@pytest.fixture
def run_dir(sample_dir: Path, tmp_path: Path) -> Path:
    """A private copy of the sample's text files. Blobs aren't needed here."""
    for name in ("run.json", "steps.jsonl", "edits.jsonl"):
        shutil.copy(sample_dir / name, tmp_path / name)
    return tmp_path


def label(id_, step, verdict="wrong", **kw) -> Label:
    return Label(id=id_, step=step, at=AT, author="hugo", verdict=verdict, **kw)


def expected_edits(sample_dir: Path) -> list[Edit]:
    lines = (sample_dir / "expected" / "edits.jsonl").read_text(encoding="utf-8").splitlines()
    return [EDITS.validate_json(line) for line in lines]


def sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_the_sample_loads_with_no_edits(sample_dir):
    assert load_run(sample_dir).id == "sample_run"
    assert len(load_steps(sample_dir)) == 318
    assert fold(load_edits(sample_dir)) == State()


def test_reloading_after_an_edit_gives_the_same_state(run_dir, sample_dir):
    """The M0 check."""
    for edit in expected_edits(sample_dir):
        in_memory = append_edit(run_dir, edit)
    from_disk = fold(load_edits(run_dir))
    assert from_disk == in_memory
    assert from_disk.critical == "step-218"
    assert from_disk.corrections["step-218"].action.target == "btn-hold"


def test_edits_never_touch_steps_and_only_grow(run_dir, sample_dir):
    steps_before = sha(run_dir / "steps.jsonl")
    log = run_dir / "edits.jsonl"
    for edit in expected_edits(sample_dir):
        before = log.read_bytes()
        append_edit(run_dir, edit)
        assert log.read_bytes().startswith(before)
    before = log.read_bytes()
    undo(run_dir, "hugo", AT, "edit-undo")
    assert log.read_bytes().startswith(before)
    assert sha(run_dir / "steps.jsonl") == steps_before


def test_the_last_label_on_a_step_wins_and_undo_brings_back_the_one_before(run_dir):
    append_edit(run_dir, label("a", "step-100", "correct"))
    state = append_edit(run_dir, label("b", "step-100", "redundant"))
    assert state.labels["step-100"].verdict == "redundant"
    state = undo(run_dir, "hugo", AT, "u1")
    assert state.labels["step-100"].verdict == "correct"
    state = undo(run_dir, "hugo", AT, "u2")
    assert "step-100" not in state.labels
    assert undo(run_dir, "hugo", AT, "u3") is None


def test_undo_removes_a_correction(run_dir):
    fix = Correction(id="c", step="step-218", at=AT, author="hugo",
                     action=Action(type="click", target="btn-hold"),
                     rationale=Reasoning(text="Hold it.", source="human"))
    assert "step-218" in append_edit(run_dir, fix).corrections
    assert "step-218" not in undo(run_dir, "hugo", AT, "u").corrections


def test_a_new_critical_label_replaces_the_old_one(run_dir):
    append_edit(run_dir, label("a", "step-200", critical=True))
    state = append_edit(run_dir, label("b", "step-218", critical=True))
    assert state.critical == "step-218"
    assert state.labels["step-200"].critical is False
    assert state.labels["step-200"].verdict == "wrong"
    state = undo(run_dir, "hugo", AT, "u")
    assert state.critical == "step-200"
    assert state.labels["step-200"].critical is True


def test_relabelling_the_critical_step_as_not_critical_clears_it(run_dir):
    append_edit(run_dir, label("a", "step-218", critical=True))
    assert append_edit(run_dir, label("b", "step-218", "correct")).critical is None


@pytest.mark.parametrize("cause", ["step-218", "step-300"])
def test_a_cause_must_come_before_the_step_and_a_refused_edit_writes_nothing(run_dir, cause):
    with pytest.raises(EditRefused):
        append_edit(run_dir, label("a", "step-218", cause_step=cause))
    assert (run_dir / "edits.jsonl").read_text(encoding="utf-8") == ""


@pytest.mark.parametrize("edit", [
    label("a", "step-999"),
    label("a", "step-218", cause_step="step-999"),
    Remove(id="r", at=AT, author="hugo", edit="nothing-by-this-id"),
])
def test_edits_pointing_at_nothing_are_refused(run_dir, edit):
    with pytest.raises(EditRefused):
        append_edit(run_dir, edit)


def test_ids_are_unique_and_an_edit_is_undone_only_once(run_dir):
    append_edit(run_dir, label("a", "step-010", "correct"))
    with pytest.raises(EditRefused):
        append_edit(run_dir, label("a", "step-011", "correct"))
    append_edit(run_dir, Remove(id="r1", at=AT, author="hugo", edit="a"))
    with pytest.raises(EditRefused):
        append_edit(run_dir, Remove(id="r2", at=AT, author="hugo", edit="a"))
