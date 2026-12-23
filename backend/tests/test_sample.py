"""The sample run says what CLAUDE.md promises. Every other test relies on it."""

import hashlib
import json
from pathlib import Path

import pytest
from pydantic import TypeAdapter

from replay.models import Edit, Element, Run, Step
from replay.store import find_blob

ELEMENTS = TypeAdapter(list[Element])
EDITS = TypeAdapter(Edit)


@pytest.fixture(scope="module")
def steps(sample_dir: Path) -> list[Step]:
    lines = (sample_dir / "steps.jsonl").read_text(encoding="utf-8").splitlines()
    return [Step.model_validate_json(line) for line in lines]


def elements(sample_dir: Path, step: Step) -> dict[str, Element]:
    data = find_blob(sample_dir, step.before.elements).read_bytes()
    return {e.id: e for e in ELEMENTS.validate_json(data)}


def test_the_run_has_318_steps_in_three_phases(sample_dir, steps):
    run = Run.model_validate_json((sample_dir / "run.json").read_text(encoding="utf-8"))
    assert run.step_count == len(steps) == 318
    assert [s.index for s in steps] == list(range(1, 319))
    assert len({s.id for s in steps}) == 318
    covered = [i for p in run.phases for i in range(p.first, p.last + 1)]
    assert covered == list(range(1, 319))


def test_it_lasts_41_minutes_with_mail_47_and_accounts_53_percent(steps):
    assert steps[0].t_start_ms == 0
    assert steps[-1].t_end_ms == 41 * 60 * 1000
    for prev, nxt in zip(steps, steps[1:], strict=False):
        assert prev.t_end_ms == nxt.t_start_ms
    total = steps[-1].t_end_ms
    by_app = {}
    for s in steps:
        by_app[s.app] = by_app.get(s.app, 0) + s.t_end_ms - s.t_start_ms
    assert {app: round(100 * ms / total) for app, ms in by_app.items()} == {
        "Mail": 47, "Accounts": 53,
    }


def test_it_processes_12_invoices(steps):
    assert len([s for s in steps if s.summary.startswith("Approve INV-")]) == 12


def test_step_62_shows_the_message_about_norvik(sample_dir, steps):
    body = elements(sample_dir, steps[61])["message-body"].value
    assert "Hold any Norvik invoice above its order total" in body


def test_step_218_approves_4180_against_an_order_of_3860(sample_dir, steps):
    step = steps[217]
    screen = elements(sample_dir, step)
    assert step.action.target == "btn-approve"
    assert screen["invoice-amount"].value == "€4,180.00"
    assert screen["order-total"].value == "€3,860.00"
    assert "btn-hold" in screen


def test_invoice_amount_last_changed_at_step_215(sample_dir, steps):
    amount = [elements(sample_dir, steps[i - 1])["invoice-amount"] for i in range(214, 219)]
    assert amount[0].value != amount[1].value
    assert all(a.value == amount[1].value and a.state == amount[1].state for a in amount[1:])
    assert amount[1].id_is_stable


def test_every_click_on_an_element_lands_inside_it(sample_dir, steps):
    for s in steps:
        if s.action.target is not None:
            x, y, w, h = elements(sample_dir, s)[s.action.target].bbox
            assert x <= s.action.x < x + w and y <= s.action.y < y + h, s.index


def test_after_is_the_next_steps_before(steps):
    for prev, nxt in zip(steps, steps[1:], strict=False):
        assert prev.after == nxt.before
    assert steps[-1].after is None


def test_every_blob_exists_and_is_named_by_its_hash(sample_dir, steps):
    refs = {s.before.image for s in steps} | {s.before.elements for s in steps}
    for ref in refs:
        path = find_blob(sample_dir, ref)
        assert "sha256:" + hashlib.sha256(path.read_bytes()).hexdigest() == ref
        assert ":" not in path.name


def test_every_element_and_reasoning_says_where_it_came_from(sample_dir, steps):
    for s in steps:
        assert s.reasoning is not None and s.reasoning.source == "model"
        for e in elements(sample_dir, s).values():
            assert e.source in ("dom", "a11y")


def test_expected_edits_mark_218_critical_and_correct_it_to_hold(sample_dir):
    lines = (sample_dir / "expected" / "edits.jsonl").read_text(encoding="utf-8").splitlines()
    label, correction = [EDITS.validate_json(line) for line in lines]
    assert (label.step, label.critical, label.failure) == ("step-218", True, "state_drift")
    assert label.cause_step == "step-062"
    assert (correction.step, correction.action.target) == ("step-218", "btn-hold")
    assert correction.rationale.source == "human"


def test_the_run_starts_with_no_edits(sample_dir):
    assert (sample_dir / "edits.jsonl").read_text(encoding="utf-8") == ""
    assert json.loads((sample_dir / "run.json").read_text(encoding="utf-8"))["id"] == "sample_run"


BARE = Path(__file__).resolve().parents[2] / "samples" / "bare_run"


def test_the_bare_run_is_12_steps_with_no_times_apps_or_elements(sample_dir):
    from replay.store import check_run

    run, steps, edits = check_run(BARE)
    assert run.id != "sample_run"  # the index is keyed by run id
    assert len(steps) == run.step_count == 12
    assert edits == [] and run.checkpoints == []
    for s in steps:
        assert s.app is None and s.t_start_ms is None and s.t_end_ms is None
        assert s.before.elements is None and s.action.target is None
        assert s.after is None or s.after.elements is None
