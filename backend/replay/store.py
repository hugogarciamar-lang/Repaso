"""Read and write run folders. See docs/ARCHITECTURE.md, section 4.

A run folder holds run.json, steps.jsonl, edits.jsonl and blobs/. A blob is a
screenshot or element list, named by the SHA-256 of its bytes, so an identical
screen is stored once. The reference is written `sha256:<hex>`, but the file name
never contains the colon, because Windows doesn't allow one.
"""

import hashlib
import re
from pathlib import Path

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
