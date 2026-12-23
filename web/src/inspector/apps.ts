// The Apps section of step details: which apps the run used, for how many
// steps and how long. Missing data stays missing (rule 3): a step with no app
// isn't given one, and a run with no times gets no time split.
import type { Step } from "../api/types";
import { durationMs } from "../format";

export interface AppRow {
  app: string;
  steps: number;
  ms: number | null; // null when none of its steps has a recorded time
  percent: number | null; // its share of the recorded time
}

export interface Apps {
  rows: AppRow[]; // in the order the run first used them
  totalMs: number | null; // recorded time of the steps with an app
  unknown: number; // steps that don't say which app they used
}

export function appsOf(steps: Step[]): Apps {
  const rows = new Map<string, { steps: number; ms: number; timed: boolean }>();
  let unknown = 0;
  for (const s of steps) {
    if (s.app == null) {
      unknown++;
      continue;
    }
    const row = rows.get(s.app) ?? { steps: 0, ms: 0, timed: false };
    const d = durationMs(s);
    row.steps++;
    if (d != null) [row.ms, row.timed] = [row.ms + d, true];
    rows.set(s.app, row);
  }
  const timed = [...rows.values()].some((r) => r.timed);
  const total = [...rows.values()].reduce((a, r) => a + r.ms, 0);
  return {
    rows: [...rows].map(([app, r]) => ({
      app,
      steps: r.steps,
      ms: r.timed ? r.ms : null,
      percent: r.timed && total > 0 ? Math.round((r.ms / total) * 100) : null,
    })),
    totalMs: timed ? total : null,
    unknown,
  };
}

/** Each app's place in the run's order, which picks its color. -1 for none. */
export function appOrder(steps: Step[]): (app: string | null) => number {
  const order = appsOf(steps).rows.map((r) => r.app);
  return (app) => (app == null ? -1 : order.indexOf(app));
}

export const APP_COLORS = ["--color-app-1", "--color-app-2"];
