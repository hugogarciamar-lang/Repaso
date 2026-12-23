import type { Phase, Step } from "../api/types";

export type Row =
  | { kind: "phase"; name: string; first: number; last: number }
  | { kind: "step"; index: number }; // index into steps, from 0

/** Phases from run.json, or from the steps' own phase ids when it has none. */
export function phasesOf(steps: Step[], phases: Phase[]): Phase[] {
  if (phases.length > 0) return phases;
  const out: Phase[] = [];
  for (const s of steps) {
    const last = out[out.length - 1];
    if (last && last.id === (s.phase ?? "")) last.last = s.index;
    else out.push({ id: s.phase ?? "", name: s.phase ?? "", first: s.index, last: s.index });
  }
  return out.filter((p) => p.name !== "" || out.length > 1);
}

/** Does a step match what was typed in "Find a step"? Its number, or words in its summary. */
export function matches(step: Step, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  if (/^\d+$/.test(q)) return String(step.index).startsWith(q);
  return step.summary.toLowerCase().includes(q);
}

/** The list's rows: a header for each phase, then its steps that match. */
export function buildRows(steps: Step[], phases: Phase[], query = ""): Row[] {
  const rows: Row[] = [];
  let p = 0;
  const ordered = phasesOf(steps, phases);
  steps.forEach((step, index) => {
    if (!matches(step, query)) return;
    while (p < ordered.length && step.index > ordered[p]!.last) p++;
    const phase = ordered[p];
    const header = rows.findLast((r) => r.kind === "phase");
    if (phase && step.index >= phase.first && (!header || header.first !== phase.first))
      rows.push({ kind: "phase", name: phase.name, first: phase.first, last: phase.last });
    rows.push({ kind: "step", index });
  });
  return rows;
}
