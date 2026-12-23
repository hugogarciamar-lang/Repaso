"""The `replay` command. See docs/ARCHITECTURE.md, section 3.

    replay open <run folder>   check a run, add it to the index, print a summary
    replay reindex             rebuild the index from the run folders
    replay schema              print the JSON Schema the web page's types are built from

`open` then starts the local server on 127.0.0.1 and opens the replay page in
the browser. `import` and `export` arrive in M2 and M5.
"""

import argparse
import sys
import threading
import webbrowser
from pathlib import Path

from replay.store import NotARun, check_run, fold, index_run, reindex

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"  # real runs live here and are never committed (rule 5)
WEB_DIST = ROOT / "web" / "dist"  # the built page, from `npm run build`
HOST = "127.0.0.1"  # never 0.0.0.0: nothing outside this computer may connect (rule 6)


def minutes(ms: int | None) -> str:
    if ms is None:
        return "length unknown"
    m, s = divmod(round(ms / 1000), 60)
    return f"{m} min {s} s" if s else f"{m} min"


def cmd_open(args) -> int:
    run_dir = Path(args.run)
    try:
        run, steps, edits = check_run(run_dir)
        row = index_run(args.index, run_dir)
    except NotARun as e:
        print(e, file=sys.stderr)
        return 1
    state = fold(edits)
    print(f"{run.id}: {run.task}")
    print(f"{row['step_count']} steps, {minutes(row['duration_ms'])}")
    for p in run.phases:
        print(f"  {p.name}: steps {p.first}–{p.last}")
    if run.checkpoints:
        print(f"Checks: {row['checks_passed']} of {row['checks_total']} passed")
    critical = next((s.index for s in steps if s.id == state.critical), None)
    marked = f"critical step {critical}" if critical else "no critical step marked"
    print(f"Edits: {len(edits)}, {marked}, {len(state.corrections)} corrected")
    print(f"Indexed in {args.index}")
    if args.no_serve:
        return 0
    serve(args.index, args.port, f"/runs/{run.id}", browser=not args.no_browser)
    return 0


def serve(index: Path, port: int, path: str, browser: bool = True) -> None:
    """Run the server until Ctrl+C, and open the page once it is listening."""
    import uvicorn

    from replay.api import create_app

    if not (WEB_DIST / "index.html").is_file():
        print("The page isn't built yet. Run: cd web; npm install; npm run build", file=sys.stderr)
        print("Or, while developing: cd web; npm run dev", file=sys.stderr)
    url = f"http://{HOST}:{port}{path}"
    print(f"Replay page: {url}  (Ctrl+C to stop)")
    if browser:
        threading.Timer(1.0, webbrowser.open, [url]).start()
    uvicorn.run(create_app(index, WEB_DIST), host=HOST, port=port, log_level="warning")


def cmd_reindex(args) -> int:
    rows, problems = reindex(args.index, args.runs)
    print(f"Indexed {len(rows)} runs in {args.index}")
    for problem in problems:
        print(f"Left out {problem}", file=sys.stderr)
    return 1 if problems else 0


def cmd_schema(args) -> int:
    import json

    from replay.api import schema

    sys.stdout.write(json.dumps(schema(), indent=2) + "\n")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="replay", description=__doc__.splitlines()[0])
    parser.add_argument("--index", type=Path, default=DATA / "index.sqlite",
                        help="where the index lives (default: data/index.sqlite)")
    sub = parser.add_subparsers(dest="command", required=True)
    p_open = sub.add_parser("open", help="check a run, index it and print a summary")
    p_open.add_argument("run", help="a run folder, the one that holds run.json")
    p_open.add_argument("--port", type=int, default=8765, help="default: 8765")
    p_open.add_argument("--no-serve", action="store_true",
                        help="check and index only, without starting the page")
    p_open.add_argument("--no-browser", action="store_true",
                        help="start the page without opening a browser")
    p_open.set_defaults(func=cmd_open)
    p_re = sub.add_parser("reindex", help="rebuild the index from the run folders")
    p_re.add_argument("--runs", type=Path, default=DATA / "runs",
                      help="folder holding run folders (default: data/runs)")
    p_re.set_defaults(func=cmd_reindex)
    p_schema = sub.add_parser("schema", help="print the JSON Schema for the web page's types")
    p_schema.set_defaults(func=cmd_schema)
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
