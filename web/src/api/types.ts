/* Generated from backend/replay/models.py by `npm run types`. Don't edit by hand. */

export type Edit = Label | Correction | Remove;

export interface Api {
  Run: Run;
  Step: Step;
  Element: Element;
  Label: Label;
  Correction: Correction;
  RunRow: RunRow;
  RunDetail: RunDetail;
  Edit: Edit;
}
export interface Run {
  schema_version: 1;
  id: string;
  task: string;
  agent: string | null;
  model: string | null;
  source: string;
  step_count: number;
  phases: Phase[];
  checkpoints: Checkpoint[];
  policy: Policy;
}
export interface Phase {
  id: string;
  name: string;
  first: number;
  last: number;
}
export interface Checkpoint {
  name: string;
  passed: boolean;
}
export interface Policy {
  allowed_use: "review_only" | "internal_training" | "licensable";
  personal_data: "unknown" | "none" | "present" | "removed";
  delete_after: string | null;
}
export interface Step {
  id: string;
  index: number;
  phase: string | null;
  app: string | null;
  window_title: string | null;
  actor: "agent" | "human";
  t_start_ms: number | null;
  t_end_ms: number | null;
  model_ms: number | null;
  before: Observation;
  after: Observation | null;
  reasoning: Reasoning | null;
  summary: string;
  action: Action;
  raw: string | null;
  reversible: boolean | null;
}
export interface Observation {
  image: string;
  width: number;
  height: number;
  scale: number;
  elements: string | null;
}
export interface Reasoning {
  text: string;
  source: "model" | "human" | "synthetic";
}
export interface Action {
  type: "click" | "double_click" | "right_click" | "drag" | "scroll" | "type" | "key" | "wait" | "observe" | "done";
  x: number | null;
  y: number | null;
  text: string | null;
  keys: string[] | null;
  target: string | null;
}
export interface Element {
  id: string;
  id_is_stable: boolean;
  role: string;
  name: string;
  value: string | null;
  state: string[];
  /**
   * @minItems 4
   * @maxItems 4
   */
  bbox: [number, number, number, number];
  source: "dom" | "a11y" | "vision" | "synthetic";
}
export interface Label {
  kind: "label";
  id: string;
  step: string;
  at: string;
  author: string;
  verdict: "correct" | "redundant" | "wrong";
  critical: boolean;
  failure: ("grounding" | "timing" | "domain_knowledge" | "verification" | "state_drift") | null;
  cause_step: string | null;
  note: string | null;
}
export interface Correction {
  kind: "correction";
  id: string;
  step: string;
  at: string;
  author: string;
  action: Action;
  rationale: Reasoning;
  executed: boolean;
}
/**
 * One run in the list, as the index has it.
 */
export interface RunRow {
  id: string;
  task: string;
  source: string;
  step_count: number;
  duration_ms: number | null;
  checks_passed: number;
  checks_total: number;
  edit_count: number;
  critical_step: string | null;
}
/**
 * A run and what its edits add up to.
 */
export interface RunDetail {
  run: Run;
  edits: (Label | Correction | Remove)[];
  labels: Label[];
  corrections: Correction[];
  critical: string | null;
}
export interface Remove {
  kind: "remove";
  id: string;
  at: string;
  author: string;
  edit: string;
}
