# Architecture

A local tool to replay a computer-use agent's run, find the step that broke it, correct that step and export clean training data.

**The measure that matters:** human minutes per verified trajectory. A feature that doesn't lower it, make a deployment safer or improve the exported data waits.

## 1. The whole system

```text
 run files ──► importer ──► run folder on disk ──► local server ──► web app
 (OSWorld,      (one per     (the only truth)       (FastAPI,        (React)
  own agents)    format)            ▲                127.0.0.1)         │
                                    └──────── edits.jsonl ◄─────────────┘
                                                  │
                                              exporter ──► SFT, preference, critic JSONL
```

Everything runs on the reviewer's computer. Nothing is uploaded, and there is no telemetry.

## 2. Decisions

| Choice | Why | Revisit when |
|---|---|---|
| Files are the truth, SQLite is an index | Easy to inspect, copy, delete and version. The index can always be rebuilt | Several people edit the same run |
| Python with FastAPI | Import, export and later training all live in Python | Not expected |
| React, TypeScript, Vite | Largest pool of examples and components | Not expected |
| Plain CSS with variables | The design tokens map one to one | Not expected |
| Zustand for the player, TanStack Query for loading, TanStack Virtual for the step list | Small, and each does one job | Not expected |
| No Electron, Postgres, accounts, cloud or OpenTelemetry | None of them helps review a run | A paying client needs one |

## 3. Repository

```text
CLAUDE.md
docs/            ARCHITECTURE.md, DESIGN.md, prototype.html
samples/         sample_run/ (invented data, safe to commit)
backend/
  pyproject.toml
  replay/
    models.py    the schema in section 5, and nothing else
    store.py     read and write run folders, fold edits, rebuild the index
    importers/   base.py, native.py, osworld_v2.py
    export.py    section 8
    api.py       section 6
    cli.py       replay open | import | export | reindex
  tests/
web/
  src/
    api/         generated types and fetch functions
    player/      store.ts, keyboard.ts, preload.ts
    screen/      Screen, HoverOutline, ElementCard, hitTest.ts
    steps/       StepList
    timeline/    Timeline (canvas), layout.ts
    inspector/   StepDetails, FailureCard, CorrectionForm
    runs/        RunsPage
    tokens.css
data/            the user's real runs, in .gitignore
```

## 4. A run on disk

```text
sample_run/
  run.json       what the run was
  steps.jsonl    what happened, one step per line, never edited
  edits.jsonl    what people changed, append-only
  blobs/ab/ab12….png   screenshots, named by the SHA-256 of their bytes
  blobs/cd/cd34….json  element lists, same naming
```

A reference is written `sha256:<64 hex>`. The file name never contains `sha256:`, because Windows doesn't allow a colon. Identical screens are stored once.

**Never edited doesn't mean never deleted.** Deleting a run removes its folder and its index rows. `policy.delete_after` says when that must happen.

## 5. Schema

This is the whole of `models.py`. Generate the TypeScript types from it and never write them by hand.

```python
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field

Ref = Annotated[str, Field(pattern=r"^sha256:[0-9a-f]{64}$")]
ElementSource = Literal["dom", "a11y", "vision", "synthetic"]
TextSource = Literal["model", "human", "synthetic"]
Failure = Literal["grounding", "timing", "domain_knowledge", "verification", "state_drift"]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Element(Model):
    id: str                      # the app's id, or one we built
    id_is_stable: bool           # false when we built it
    role: str
    name: str
    value: str | None = None
    state: list[str] = []
    bbox: tuple[int, int, int, int]  # x, y, width, height in screenshot pixels
    source: ElementSource


class Observation(Model):
    image: Ref
    width: int
    height: int
    scale: float = 1.0           # display scale factor when captured
    elements: Ref | None = None  # blob holding list[Element]; None = no element data


class Action(Model):
    type: Literal["click", "double_click", "right_click", "drag", "scroll",
                  "type", "key", "wait", "observe", "done"]
    x: int | None = None         # screenshot pixels, never normalized here
    y: int | None = None
    text: str | None = None
    keys: list[str] | None = None
    target: str | None = None    # Element.id when known


class Reasoning(Model):
    text: str
    source: TextSource


class Step(Model):
    id: str
    index: int                   # starts at 1
    phase: str | None = None
    app: str | None = None
    window_title: str | None = None
    actor: Literal["agent", "human"] = "agent"
    t_start_ms: int | None = None
    t_end_ms: int | None = None
    model_ms: int | None = None  # time the model spent thinking
    before: Observation          # what the agent saw when it decided
    after: Observation | None = None
    reasoning: Reasoning | None = None
    summary: str                 # short text for the step list
    action: Action
    raw: str | None = None       # the original call, untouched
    reversible: bool | None = None


class Phase(Model):
    id: str
    name: str
    first: int
    last: int


class Checkpoint(Model):
    name: str
    passed: bool


class Policy(Model):
    allowed_use: Literal["review_only", "internal_training", "licensable"] = "review_only"
    personal_data: Literal["unknown", "none", "present", "removed"] = "unknown"
    delete_after: str | None = None   # ISO date


class Run(Model):
    schema_version: Literal[1] = 1
    id: str
    task: str
    agent: str | None = None
    model: str | None = None
    source: str                  # which importer made it
    step_count: int
    phases: list[Phase] = []
    checkpoints: list[Checkpoint] = []
    policy: Policy = Policy()


class Label(Model):
    kind: Literal["label"] = "label"
    id: str
    step: str
    at: str                      # ISO time, UTC
    author: str
    verdict: Literal["correct", "redundant", "wrong"]
    critical: bool = False       # the step that doomed the run
    failure: Failure | None = None
    cause_step: str | None = None
    note: str | None = None


class Correction(Model):
    kind: Literal["correction"] = "correction"
    id: str
    step: str
    at: str
    author: str
    action: Action
    rationale: Reasoning
    executed: bool = False       # true only if it was run live


class Remove(Model):
    kind: Literal["remove"] = "remove"
    id: str
    at: str
    author: str
    edit: str                    # id of the edit being undone


Edit = Annotated[Label | Correction | Remove, Field(discriminator="kind")]
```

### Rules the types can't express

1. `steps.jsonl` is written once, by the importer. No other code opens it for writing.
2. **A correction is a branch.** Every step after it still shows the results of the wrong action.
3. The current state of a step is the last label and the last correction on it that no `remove` has undone.
4. A run has at most one critical label in force. A new one replaces the old.
5. `cause_step` comes before the step it explains.
6. A rationale uses only what was visible up to that step. Software can't check this, so the form asks for it.
7. Missing data stays `None`. An importer never invents a time, an app name or an element.

## 6. Server

Binds to `127.0.0.1` only.

| Method and path | Returns |
|---|---|
| `GET /api/runs` | Index rows for the list |
| `GET /api/runs/{run}` | `Run` plus its folded edits |
| `GET /api/runs/{run}/steps` | All steps. 500 steps are small without their images |
| `GET /api/runs/{run}/blobs/{sha}` | An image or element list, cached forever |
| `GET /api/runs/{run}/thumbs/{sha}` | A 240 px WebP, made on first request |
| `POST /api/runs/{run}/edits` | Appends one `Edit` |
| `POST /api/runs/{run}/export` | JSONL plus a list of what was left out and why |

**Safety**
- Reject a request whose `Host` or `Origin` isn't the local server, so other websites can't read runs.
- Accept only 64 hex characters as a blob name.
- When unpacking a zip, refuse any path that leaves the target folder.
- Show everything from a run as text, never as HTML. Screens and messages in a run may be hostile.

## 7. Where hover data comes from

Use the best source available for each step, and always show which one it was.

| Order | Source | Gives | Trust |
|---|---|---|---|
| 1 | `dom` | Page structure, for browsers | High |
| 2 | `a11y` | Accessibility tree, for desktop apps | High when the app supports it |
| 3 | `vision` | Boxes and labels detected in the image | Lower, above all for state |
| 4 | none | Click position only | No hover |

- **Finding the element:** of all boxes containing the pointer, take the smallest. On a tie, take the later one in the list.
- **Built ids:** when an app gives no id, hash the role, the name and the chain of parents. Set `id_is_stable` to false.
- **Last changed:** walk back until the same id has a different value or state. Say "unknown" if the id isn't stable.
- **When we capture:** take the tree and the screenshot back to back, and convert the tree's boxes to screenshot pixels using `scale`.

## 8. Export

| File | One line per | Includes |
|---|---|---|
| `preference.jsonl` | Corrected step | Same screen, rejected action, chosen action |
| `sft.jsonl` | Run, in AgentNet's layout | Steps labelled correct, plus the corrected step as the last one |
| `critic.jsonl` | Labelled step | Verdict, failure type, cause |

1. Nothing after the critical step is exported as SFT unless the correction has `executed: true` and the later steps were recorded from it.
2. Steps nobody labelled are left out and counted in the report.
3. Coordinates are divided by the image size here, and only here.
4. Every line says whether its reasoning came from the model or a person.
5. An export for use outside the company is refused unless `allowed_use` is `licensable` and `personal_data` is `none` or `removed`.
6. This is not reinforcement-learning data on its own. That also needs an environment that can be reset and a way to check success.

**Anonymized is a legal claim.** `removed` means a person checked the redacted result. It doesn't mean a lawyer agreed.

## 9. Speed

Measured on a 500-step run on a normal laptop:

- Changing step: under 50 ms when the image is already loaded. Preload 5 steps ahead and 2 behind.
- Hover: under 16 ms. Load the step's elements once and search them in memory.
- Timeline: one canvas, redrawn at most once per frame.
- Step list: only visible rows exist on the page.

## 10. Build order

Each milestone ends with something you can use. Don't start the next one until its check passes.

| | Build | Done when |
|---|---|---|
| **M0** | Schema, store, `replay open samples/sample_run` | Tests load the sample, and reloading after an edit gives the same state |
| **M1** | Replay page: screen, step list, timeline, keyboard | You can go from step 1 to 318 with the keyboard and jump to any step |
| **M2** | OSWorld 2.0 importer | One real run opens. Look at real files first. Don't guess the format |
| **M3** | Hover, for runs with element data | Hovering Amount at step 218 shows `invoice-amount`, last changed at step 215 |
| **M4** | Labels and corrections | Correcting step 218 survives a restart, and undo works |
| **M5** | Export | The output for the sample equals `expected/preference.jsonl` |
| **M6** | Runs page | You can review 20 runs one after another without touching a file |
| **M7** | Capture script for Windows | A real app on this computer can be hovered in the replay |
| **M8** | Redaction: draw a box, burn it into the image, replace the text | The original pixels and text are absent from the exported files |

Later: suggested failures, comparing runs, live approval of risky actions, and taking over from the agent.
