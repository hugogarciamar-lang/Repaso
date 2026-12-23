"""The only definition of the data. See docs/ARCHITECTURE.md, section 5.

Change this file first, then regenerate the TypeScript types. Any change raises
Run.schema_version and comes with a migration and a test.
"""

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
