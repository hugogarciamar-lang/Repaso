"""The local server. See docs/ARCHITECTURE.md, section 6.

It reads run folders through store.py and hands them to the web page as JSON.
It binds to 127.0.0.1 only (rule 6), and refuses any request whose Host or
Origin isn't this computer, so a website open in another tab can't read runs.

M1 serves runs, steps and blobs. Edits arrive in M4, export in M5.
"""

from pathlib import Path
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from pydantic import BaseModel

from replay.models import Correction, Edit, Label, Run, Step
from replay.store import HEX64, find_blob, fold, list_runs, load_edits, load_run, load_steps

LOCAL_HOSTS = {"127.0.0.1", "localhost"}


# Shapes the server sends that aren't stored on disk. They live here, not in
# models.py, because models.py holds only the run format.


class RunRow(BaseModel):
    """One run in the list, as the index has it."""

    id: str
    task: str
    source: str
    step_count: int
    duration_ms: int | None
    checks_passed: int
    checks_total: int
    edit_count: int
    critical_step: str | None


class RunDetail(BaseModel):
    """A run and what its edits add up to."""

    run: Run
    edits: list[Edit]
    labels: list[Label]  # the label in force on each labelled step
    corrections: list[Correction]
    critical: str | None  # id of the critical step, if one is marked


def _host_is_local(host: str) -> bool:
    """True for a Host header such as `127.0.0.1:8765` or `localhost`."""
    return urlsplit("//" + host).hostname in LOCAL_HOSTS


def _origin_is_local(origin: str) -> bool:
    """True for an Origin header such as `http://127.0.0.1:5173`."""
    return urlsplit(origin).hostname in LOCAL_HOSTS


def create_app(index_path: Path, web_dist: Path | None = None) -> FastAPI:
    """Build the server for the runs listed in the index at index_path.

    web_dist is the built page (web/dist). Without it, only /api answers, which
    is how it runs during development behind Vite.
    """
    app = FastAPI(title="replay", docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def only_this_computer(request: Request, call_next):
        host = request.headers.get("host", "")
        origin = request.headers.get("origin")
        if not _host_is_local(host) or (origin is not None and not _origin_is_local(origin)):
            return JSONResponse({"detail": "Only this computer can use this server."}, 403)
        return await call_next(request)

    def run_dir(run_id: str) -> Path:
        for row in list_runs(index_path):
            if row["id"] == run_id:
                return Path(row["path"])
        raise HTTPException(404, f"No run called {run_id}. Open it with replay open first.")

    @app.get("/api/runs")
    def runs() -> list[RunRow]:
        return [RunRow.model_validate(row) for row in list_runs(index_path)]

    @app.get("/api/runs/{run_id}")
    def run(run_id: str) -> RunDetail:
        folder = run_dir(run_id)
        edits = load_edits(folder)
        state = fold(edits)
        return RunDetail(
            run=load_run(folder),
            edits=edits,
            labels=list(state.labels.values()),
            corrections=list(state.corrections.values()),
            critical=state.critical,
        )

    @app.get("/api/runs/{run_id}/steps")
    def steps(run_id: str) -> list[Step]:
        return load_steps(run_dir(run_id))

    @app.get("/api/runs/{run_id}/blobs/{sha}")
    def blob(run_id: str, sha: str) -> Response:
        if not HEX64.fullmatch(sha):
            raise HTTPException(400, "A blob name is 64 hex characters.")
        try:
            path = find_blob(run_dir(run_id), "sha256:" + sha)
        except FileNotFoundError:
            raise HTTPException(404, "This run has no such blob.") from None
        # The name is the hash of the bytes, so they never change.
        return FileResponse(path, headers={"Cache-Control": "public, max-age=31536000, immutable"})

    if web_dist is not None and (web_dist / "index.html").is_file():
        root = web_dist.resolve()

        @app.get("/{path:path}", include_in_schema=False)
        def page(path: str) -> FileResponse:
            if path.startswith("api/"):
                raise HTTPException(404)
            file = (root / path).resolve()
            if path and file.is_file() and file.is_relative_to(root):
                return FileResponse(file)
            return FileResponse(root / "index.html")  # the page routes the rest itself

    return app
