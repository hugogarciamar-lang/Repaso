"""Rules the schema itself enforces. Rules it can't express are tested in test_store.py."""

import pytest
from pydantic import TypeAdapter, ValidationError

from replay.models import Correction, Edit, Label, Observation, Remove, Run, Step

EDIT = TypeAdapter(Edit)
SHA = "sha256:" + "ab" * 32


def test_a_blob_reference_is_sha256_and_64_lowercase_hex():
    Observation(image=SHA, width=1280, height=800)
    for bad in ["ab" * 32, "sha256:" + "AB" * 32, "sha256:" + "ab" * 31, "sha256:../etc/passwd"]:
        with pytest.raises(ValidationError):
            Observation(image=bad, width=1280, height=800)


def test_unknown_fields_are_refused_so_importer_typos_fail_loudly():
    with pytest.raises(ValidationError):
        Run(id="r", task="t", source="native", step_count=1, stepcount=1)


def test_missing_data_stays_empty():
    step = Step(
        id="s1", index=1, summary="Open Mail",
        before={"image": SHA, "width": 1280, "height": 800},
        action={"type": "click", "x": 10, "y": 20},
    )
    assert step.t_start_ms is None
    assert step.app is None
    assert step.reasoning is None
    assert step.before.elements is None


def test_an_edit_line_is_read_as_the_kind_it_names():
    base = {"id": "e", "at": "2026-12-23T10:00:00Z", "author": "hugo"}
    label = EDIT.validate_python({**base, "kind": "label", "step": "s1", "verdict": "wrong"})
    fix = EDIT.validate_python({
        **base, "kind": "correction", "step": "s1",
        "action": {"type": "click", "target": "btn-hold"},
        "rationale": {"text": "Hold it", "source": "human"},
    })
    undo = EDIT.validate_python({**base, "kind": "remove", "edit": "e0"})
    assert (type(label), type(fix), type(undo)) == (Label, Correction, Remove)
    assert fix.executed is False


def test_a_new_schema_version_is_refused_until_there_is_a_migration():
    with pytest.raises(ValidationError):
        Run(schema_version=2, id="r", task="t", source="native", step_count=1)
