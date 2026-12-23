import type { Phase, Step } from "../api/types";

export type Row =
  | { kind: "phase"; name: string; first: number; last: number; open: boolean }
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

/** Phases the person folded or opened, by their first step. A phase they
 *  haven't touched is open only while it holds the current step. */
export type Folds = Record<number, boolean>;

export function phaseOpen(folds: Folds, phase: { first: number; last: number }, current: number) {
  return folds[phase.first] ?? (current >= phase.first && current <= phase.last);
}

/** The list's rows: a header for each phase, then its steps that match. A
 *  folded phase shows only its header. While finding, every phase is open. */
export function buildRows(
  steps: Step[], phases: Phase[], query = "", isOpen: (phase: Phase) => boolean = () => true,
): Row[] {
  const rows: Row[] = [];
  let p = 0;
  const ordered = phasesOf(steps, phases);
  steps.forEach((step, index) => {
    if (!matches(step, query)) return;
    while (p < ordered.length && step.index > ordered[p]!.last) p++;
    const phase = ordered[p];
    const header = rows.findLast((r) => r.kind === "phase");
    const inPhase = phase && step.index >= phase.first;
    const open = !inPhase || query.trim() !== "" || isOpen(phase);
    if (inPhase && (!header || header.first !== phase.first))
      rows.push({ kind: "phase", name: phase.name, first: phase.first, last: phase.last, open });
    if (open) rows.push({ kind: "step", index });
  });
  return rows;
}
