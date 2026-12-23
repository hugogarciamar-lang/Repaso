"""Read and write run folders. See docs/ARCHITECTURE.md, section 4.

A run folder holds run.json, steps.jsonl, edits.jsonl and blobs/. A blob is a
screenshot or element list, named by the SHA-256 of its bytes, so an identical
screen is stored once. The reference is written `sha256:<hex>`, but the file name
never contains the colon, because Windows doesn't allow one.
"""

import hashlib
import os
import re
from dataclasses import dataclass, field
from pathlib import Path

from pydantic import TypeAdapter

from replay.models import Correction, Edit, Label, Remove, Run, Step

HEX64 = re.compile(r"[0-9a-f]{64}")


def blob_ref(data: bytes) -> str:
    """The reference for these bytes: `sha256:` and 64 lowercase hex characters."""
    return "sha256:" + hashlib.sha256(data).hexdigest()


def _digest(ref: str) -> str:
    digest = ref.removeprefix("sha256:")
    if not HEX64.fullmatch(digest):
        raise ValueError(f"Not a blob reference: {ref!r}")
    return digest


def put_blob(run_dir: Path, data: bytes, ext: str) -> str:
    """Store bytes under blobs/ab/ab12….ext and return their reference.

    Writing the same bytes twice keeps one file.
    """
    ref = blob_ref(data)
    digest = _digest(ref)
    path = run_dir / "blobs" / digest[:2] / f"{digest}.{ext}"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return ref


def find_blob(run_dir: Path, ref: str) -> Path:
    """The file holding a blob. Raises FileNotFoundError if the run doesn't have it."""
    digest = _digest(ref)
    for path in (run_dir / "blobs" / digest[:2]).glob(f"{digest}.*"):
        return path
    raise FileNotFoundError(f"Blob {ref} is missing from {run_dir}")


# ---------------------------------------------------------------------------
# Loading a run
# ---------------------------------------------------------------------------

EDIT = TypeAdapter(Edit)


def load_run(run_dir: Path) -> Run:
    return Run.model_validate_json((run_dir / "run.json").read_text(encoding="utf-8"))


def load_steps(run_dir: Path) -> list[Step]:
    """Read steps.jsonl. Only an importer ever writes it, once (rule 1)."""
    with open(run_dir / "steps.jsonl", encoding="utf-8") as f:
        return [Step.model_validate_json(line) for line in f if line.strip()]


def load_edits(run_dir: Path) -> list[Edit]:
    path = run_dir / "edits.jsonl"
    if not path.exists():
        return []
    with open(path, encoding="utf-8") as f:
        return [EDIT.validate_json(line) for line in f if line.strip()]


# ---------------------------------------------------------------------------
# Folding edits into the current state
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class State:
    """What the edits add up to. Recomputed from edits.jsonl, never stored."""

    labels: dict[str, Label] = field(default_factory=dict)  # step id -> label in force
    corrections: dict[str, Correction] = field(default_factory=dict)  # step id -> correction
    critical: str | None = None  # the one step marked critical, if any


def in_force(edits: list[Edit]) -> list[Label | Correction]:
    """Labels and corrections that no remove has undone, oldest first."""
    removed = {e.edit for e in edits if isinstance(e, Remove)}
    return [e for e in edits if not isinstance(e, Remove) and e.id not in removed]


def fold(edits: list[Edit]) -> State:
    """Replay the edits in order and return where they end up.

    The last label and the last correction on each step win (rule 3). Only the
    newest critical label counts; an older one stays as a label but stops being
    critical (rule 4).
    """
    labels: dict[str, Label] = {}
    corrections: dict[str, Correction] = {}
    critical: str | None = None
    for e in in_force(edits):
        if isinstance(e, Correction):
            corrections[e.step] = e
            continue
        labels[e.step] = e
        if e.critical:
            if critical is not None and critical != e.step and critical in labels:
                labels[critical] = labels[critical].model_copy(update={"critical": False})
            critical = e.step
        elif critical == e.step:
            critical = None
    return State(labels=labels, corrections=corrections, critical=critical)


# ---------------------------------------------------------------------------
# Adding an edit
# ---------------------------------------------------------------------------


class EditRefused(ValueError):
    """The edit breaks a rule, so it wasn't written."""


def check_edit(edit: Edit, steps: list[Step], edits: list[Edit]) -> None:
    index = {s.id: s.index for s in steps}
    if any(e.id == edit.id for e in edits):
        raise EditRefused(f"An edit with id {edit.id} already exists.")
    if isinstance(edit, Remove):
        if edit.edit not in {e.id for e in in_force(edits)}:
            raise EditRefused(f"There is no label or correction {edit.edit} to undo.")
        return
    if edit.step not in index:
        raise EditRefused(f"This run has no step {edit.step}.")
    if isinstance(edit, Label) and edit.cause_step is not None:
        if edit.cause_step not in index:
            raise EditRefused(f"This run has no step {edit.cause_step}.")
        if index[edit.cause_step] >= index[edit.step]:
            raise EditRefused("The cause must come before the step it explains (rule 5).")


def append_edit(run_dir: Path, edit: Edit) -> State:
    """Check one edit, add it to the end of edits.jsonl and return the new state.

    The file only grows. Nothing in it is ever rewritten.
    """
    edits = load_edits(run_dir)
    check_edit(edit, load_steps(run_dir), edits)
    with open(run_dir / "edits.jsonl", "a", encoding="utf-8", newline="\n") as f:
        f.write(edit.model_dump_json(exclude_none=True) + "\n")
        f.flush()
        os.fsync(f.fileno())
    return fold([*edits, edit])


def undo(run_dir: Path, author: str, at: str, edit_id: str) -> State | None:
    """Undo the newest label or correction still in force. None if there's nothing to undo."""
    edits = load_edits(run_dir)
    live = in_force(edits)
    if not live:
        return None
    return append_edit(run_dir, Remove(id=edit_id, at=at, author=author, edit=live[-1].id))
