"""The `replay` command. See docs/ARCHITECTURE.md, section 3.

    replay open <run folder>   check a run, add it to the index, print a summary
    replay reindex             rebuild the index from the run folders

`import` and `export` arrive in M2 and M5. In M1, `open` will also start the
local server and the replay page.
"""

import argparse
import sys
from pathlib import Path

from replay.store import NotARun, check_run, fold, index_run, reindex

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"  # real runs live here and are never committed (rule 5)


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
    print("The replay page arrives in M1.")
    return 0


def cmd_reindex(args) -> int:
    rows, problems = reindex(args.index, args.runs)
    print(f"Indexed {len(rows)} runs in {args.index}")
    for problem in problems:
        print(f"Left out {problem}", file=sys.stderr)
    return 1 if problems else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="replay", description=__doc__.splitlines()[0])
    parser.add_argument("--index", type=Path, default=DATA / "index.sqlite",
                        help="where the index lives (default: data/index.sqlite)")
    sub = parser.add_subparsers(dest="command", required=True)
    p_open = sub.add_parser("open", help="check a run, index it and print a summary")
    p_open.add_argument("run", help="a run folder, the one that holds run.json")
    p_open.set_defaults(func=cmd_open)
    p_re = sub.add_parser("reindex", help="rebuild the index from the run folders")
    p_re.add_argument("--runs", type=Path, default=DATA / "runs",
                      help="folder holding run folders (default: data/runs)")
    p_re.set_defaults(func=cmd_reindex)
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
