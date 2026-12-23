"""The local server: what it serves, and who it refuses."""

import importlib.util
import json
import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from replay.api import create_app
from replay.store import index_run


def serve(run_dir: Path, index: Path, web_dist: Path | None = None) -> TestClient:
    index_run(index, run_dir)
    return TestClient(create_app(index, web_dist), base_url="http://127.0.0.1:8765")


@pytest.fixture
def client(sample_dir: Path, tmp_path: Path) -> TestClient:
    """Serves the sample itself, read only. A test that adds edits uses run_copy."""
    return serve(sample_dir, tmp_path / "index.sqlite")


def test_lists_the_runs_in_the_index(client):
    [row] = client.get("/api/runs").json()
    assert (row["id"], row["step_count"], row["duration_ms"]) == ("sample_run", 318, 2_460_000)


def test_serves_every_step_in_order(client):
    steps = client.get("/api/runs/sample_run/steps").json()
    assert [s["index"] for s in steps] == list(range(1, 319))
    assert steps[217]["summary"] == "Approve INV-2038"


def test_a_run_with_no_edits_has_no_critical_step(client):
    detail = client.get("/api/runs/sample_run").json()
    assert detail["run"]["step_count"] == 318
    assert (detail["edits"], detail["critical"]) == ([], None)


def test_the_run_comes_with_its_edits_folded(run_copy, sample_dir, tmp_path):
    shutil.copyfile(sample_dir / "expected" / "edits.jsonl", run_copy / "edits.jsonl")
    client = serve(run_copy, tmp_path / "index.sqlite")
    detail = client.get("/api/runs/sample_run").json()
    assert detail["critical"] == "step-218"
    [label] = detail["labels"]
    assert (label["cause_step"], label["failure"]) == ("step-062", "state_drift")
    [correction] = detail["corrections"]
    assert correction["action"]["target"] == "btn-hold"


def test_serves_a_screenshot_and_lets_the_browser_keep_it(client):
    step = client.get("/api/runs/sample_run/steps").json()[0]
    sha = step["before"]["image"].removeprefix("sha256:")
    r = client.get(f"/api/runs/sample_run/blobs/{sha}")
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/png"
    assert "immutable" in r.headers["cache-control"]


def test_serves_an_element_list_as_json(client):
    step = client.get("/api/runs/sample_run/steps").json()[0]
    sha = step["before"]["elements"].removeprefix("sha256:")
    elements = json.loads(client.get(f"/api/runs/sample_run/blobs/{sha}").content)
    assert {"id", "role", "name", "bbox", "source"} <= elements[0].keys()


@pytest.mark.parametrize("name", ["..%2F..%2Frun.json", "ABC", "0" * 63, "g" * 64, "0" * 65])
def test_a_blob_name_must_be_64_hex_characters(client, name):
    assert client.get(f"/api/runs/sample_run/blobs/{name}").status_code in (400, 404)


def test_an_unknown_run_says_what_to_do(client):
    r = client.get("/api/runs/nope")
    assert r.status_code == 404
    assert "replay open" in r.json()["detail"]


@pytest.mark.parametrize("host", ["127.0.0.1:8765", "localhost:5173", "localhost"])
def test_accepts_requests_from_this_computer(client, host):
    assert client.get("/api/runs", headers={"host": host}).status_code == 200


@pytest.mark.parametrize("host", ["evil.example", "evil.example:8765", "192.168.1.20:8765"])
def test_refuses_a_host_that_isnt_this_computer(client, host):
    # A site that points its own name at 127.0.0.1 still sends its name as Host.
    assert client.get("/api/runs", headers={"host": host}).status_code == 403


@pytest.mark.parametrize("origin", ["https://evil.example", "null", "http://127.0.0.1.evil.example"])
def test_refuses_another_websites_page(client, origin):
    assert client.get("/api/runs", headers={"origin": origin}).status_code == 403


def test_accepts_the_page_during_development(client):
    assert client.get("/api/runs", headers={"origin": "http://localhost:5173"}).status_code == 200


def test_serves_the_built_page_for_any_page_address(sample_dir, tmp_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<!doctype html><title>replay</title>", encoding="utf-8")
    c = serve(sample_dir, tmp_path / "index.sqlite", dist)
    assert "<title>replay</title>" in c.get("/runs/sample_run").text
    assert c.get("/api/nothing").status_code == 404
    assert c.get("/..%2F..%2Findex.sqlite").text.startswith("<!doctype html>")


def test_nothing_can_send_telemetry():
    # FastAPI depends on opentelemetry-api, which on its own records nothing and
    # sends nothing. Data leaves only if an SDK or exporter is installed (rule 6).
    for name in ("opentelemetry.sdk", "opentelemetry.exporter"):
        try:
            found = importlib.util.find_spec(name) is not None
        except ModuleNotFoundError:
            found = False
        assert not found, f"{name} is installed"


def test_the_schema_for_the_page_has_every_field_of_a_step():
    from replay.api import schema
    from replay.models import Step

    step = schema()["$defs"]["Step"]
    assert set(step["required"]) == set(Step.model_fields)


def test_makes_a_240_px_thumbnail_once_and_keeps_it(sample_dir, tmp_path):
    from io import BytesIO

    from PIL import Image

    client = serve(sample_dir, tmp_path / "index.sqlite")
    step = client.get("/api/runs/sample_run/steps").json()[0]
    sha = step["before"]["image"].removeprefix("sha256:")
    r = client.get(f"/api/runs/sample_run/thumbs/{sha}")
    assert r.headers["content-type"] == "image/webp"
    with Image.open(BytesIO(r.content)) as thumb:
        assert thumb.size == (240, 150)  # 1280 × 800 keeps its proportions
    cached = tmp_path / "cache" / "thumbs" / sha[:2] / f"{sha}.webp"
    assert cached.is_file()
    assert not list(sample_dir.rglob("*.webp"))  # the run folder is never written to


def test_an_element_list_has_no_thumbnail(client):
    step = client.get("/api/runs/sample_run/steps").json()[0]
    sha = step["before"]["elements"].removeprefix("sha256:")
    assert client.get(f"/api/runs/sample_run/thumbs/{sha}").status_code == 400
