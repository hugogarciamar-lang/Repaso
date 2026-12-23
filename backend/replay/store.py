"""Read and write run folders. See docs/ARCHITECTURE.md, section 4.

A run folder holds run.json, steps.jsonl, edits.jsonl and blobs/. A blob is a
screenshot or element list, named by the SHA-256 of its bytes, so an identical
screen is stored once. The reference is written `sha256:<hex>`, but the file name
never contains the colon, because Windows doesn't allow one.
"""

import hashlib
import os
import re
import sqlite3
from contextlib import closing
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


# ---------------------------------------------------------------------------
# Checking a run folder
# ---------------------------------------------------------------------------


class NotARun(ValueError):
    """The folder can't be opened as a run. The message says what to do."""


def check_run(run_dir: Path) -> tuple[Run, list[Step], list[Edit]]:
    """Load everything in a run folder and confirm it holds together."""
    if not (run_dir / "run.json").is_file():
        raise NotARun(f"{run_dir} isn't a run. Choose a folder that contains run.json.")
    if not (run_dir / "steps.jsonl").is_file():
        raise NotARun(f"{run_dir} has no steps.jsonl. Import the run again.")
    run, steps, edits = load_run(run_dir), load_steps(run_dir), load_edits(run_dir)
    if run.step_count != len(steps):
        raise NotARun(f"run.json says {run.step_count} steps but steps.jsonl has {len(steps)}.")
    refs = set()
    for s in steps:
        for obs in (s.before, s.after):
            if obs is not None:
                refs.add(obs.image)
                if obs.elements is not None:
                    refs.add(obs.elements)
    missing = []
    for ref in sorted(refs):
        try:
            find_blob(run_dir, ref)
        except FileNotFoundError:
            missing.append(ref)
    if missing:
        raise NotARun(f"{len(missing)} screenshots or element lists are missing from blobs/, "
                      f"starting with {missing[0]}. Import the run again.")
    return run, steps, edits


# ---------------------------------------------------------------------------
# The index: one SQLite row per run, rebuilt from the folders at any time
# ---------------------------------------------------------------------------

INDEX_COLUMNS = """
    id TEXT PRIMARY KEY,
    path TEXT NOT NULL,
    task TEXT NOT NULL,
    source TEXT NOT NULL,
    step_count INTEGER NOT NULL,
    duration_ms INTEGER,
    checks_passed INTEGER NOT NULL,
    checks_total INTEGER NOT NULL,
    edit_count INTEGER NOT NULL,
    critical_step TEXT
"""


def _connect(index_path: Path) -> sqlite3.Connection:
    index_path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(index_path)
    db.row_factory = sqlite3.Row
    db.execute(f"CREATE TABLE IF NOT EXISTS runs ({INDEX_COLUMNS})")
    return db


def _insert(db: sqlite3.Connection, row: dict) -> None:
    columns = ", ".join(row)
    marks = ", ".join("?" * len(row))
    db.execute(f"INSERT OR REPLACE INTO runs ({columns}) VALUES ({marks})", list(row.values()))


def index_row(run_dir: Path, run: Run, steps: list[Step], edits: list[Edit]) -> dict:
    starts = [s.t_start_ms for s in steps]
    ends = [s.t_end_ms for s in steps]
    known = None not in starts and None not in ends and steps
    return {
        "id": run.id,
        "path": str(run_dir.resolve()),
        "task": run.task,
        "source": run.source,
        "step_count": len(steps),
        "duration_ms": ends[-1] - starts[0] if known else None,  # unknown stays empty
        "checks_passed": sum(c.passed for c in run.checkpoints),
        "checks_total": len(run.checkpoints),
        "edit_count": len(edits),
        "critical_step": fold(edits).critical,
    }


def index_run(index_path: Path, run_dir: Path) -> dict:
    """Check a run folder and add or refresh its row."""
    row = index_row(run_dir, *check_run(run_dir))
    with closing(_connect(index_path)) as db, db:
        _insert(db, row)
    return row


def list_runs(index_path: Path) -> list[dict]:
    with closing(_connect(index_path)) as db:
        return [dict(r) for r in db.execute("SELECT * FROM runs ORDER BY id")]


def reindex(index_path: Path, runs_dir: Path) -> tuple[list[dict], list[str]]:
    """Throw the index away and build it again from the folders.

    It reads every run in runs_dir and every folder the old index pointed at.
    Returns the new rows and the problems that kept a folder out.
    """
    folders = {p.resolve() for p in runs_dir.glob("*/") if (p / "run.json").is_file()}
    if index_path.exists():
        folders |= {Path(r["path"]) for r in list_runs(index_path) if Path(r["path"]).exists()}
    rows, problems = [], []
    for folder in sorted(folders):
        try:
            rows.append(index_row(folder, *check_run(folder)))
        except (NotARun, ValueError) as e:
            problems.append(f"{folder}: {e}")
    with closing(_connect(index_path)) as db, db:
        db.execute("DELETE FROM runs")
        for row in rows:
            _insert(db, row)
    return rows, problems
