// Where each bar of the timeline goes. Plain functions, so they can be tested
// without a browser; Timeline.tsx only draws what these return.
import type { Label, Phase, Step } from "../api/types";
import { durationMs } from "../format";

/** Sizes in CSS pixels, from the Paper file. */
export const G = {
  height: 122, // the canvas
  base: 108, // bottom of the bars
  minBar: 14,
  maxBar: 46,
  markBar: 50, // the cause and the critical step
  unknownBar: 4, // a step with no recorded time: a stub, not a guess
  gap: 8, // between phases
  appLineY: 112,
  appLineH: 3,
  arcTop: 10,
  arcFoot: 52,
} as const;

export interface Group {
  name: string;
  first: number; // index into steps, from 0
  last: number;
  x: number;
  width: number;
}

export interface Layout {
  width: number;
  slot: number; // horizontal space per step
  barWidth: number;
  groups: Group[];
  x: number[]; // left edge of each step's bar
  h: number[]; // height of each step's bar
}

/** Consecutive steps that share a phase. */
function groupsOf(steps: Step[], phases: Phase[]): Omit<Group, "x" | "width">[] {
  const phaseOf = (s: Step) =>
    phases.find((p) => s.index >= p.first && s.index <= p.last) ?? null;
  const groups: Omit<Group, "x" | "width">[] = [];
  let key: string | null = null;
  steps.forEach((s, i) => {
    const phase = phaseOf(s);
    const k = phase?.id ?? s.phase ?? "";
    if (k !== key || groups.length === 0) {
      groups.push({ name: phase?.name ?? s.phase ?? "", first: i, last: i });
      key = k;
    } else groups[groups.length - 1]!.last = i;
  });
  return groups;
}

export function layoutTimeline(steps: Step[], phases: Phase[], width: number): Layout {
  const bare = groupsOf(steps, phases);
  const n = Math.max(1, steps.length);
  const slot = Math.max(0, (width - G.gap * (bare.length - 1)) / n);
  const groups = bare.map((g, gi) => ({
    ...g,
    x: g.first * slot + gi * G.gap,
    width: (g.last - g.first + 1) * slot,
  }));
  const x: number[] = [];
  groups.forEach((g) => {
    for (let i = g.first; i <= g.last; i++) x[i] = g.x + (i - g.first) * slot;
  });

  // Taller when the step took longer. A square root keeps one slow step from
  // flattening all the others.
  const durations = steps.map(durationMs);
  const known = durations.filter((d): d is number => d != null).map(Math.sqrt);
  const lo = Math.min(...known);
  const hi = Math.max(...known);
  const h = durations.map((d) => {
    if (d == null) return G.unknownBar;
    if (hi === lo) return (G.minBar + G.maxBar) / 2;
    return G.minBar + ((Math.sqrt(d) - lo) / (hi - lo)) * (G.maxBar - G.minBar);
  });

  return { width, slot, barWidth: Math.max(1, Math.min(3, slot * 0.7)), groups, x, h };
}

/** The step under a point on the timeline, or null between phases' edges. */
export function stepAt(layout: Layout, px: number): number | null {
  const { groups, slot } = layout;
  if (groups.length === 0 || slot <= 0) return null;
  // In a gap, take the nearer phase.
  let g = groups[0]!;
  for (const group of groups) if (px >= group.x - G.gap / 2) g = group;
  const i = g.first + Math.floor((px - g.x) / slot);
  return Math.max(g.first, Math.min(g.last, i));
}

export interface AppShare {
  app: string;
  ms: number;
  percent: number;
}

/** Each app's share of the recorded time, in the order the run first used them. */
export function appShares(steps: Step[]): AppShare[] {
  const ms = new Map<string, number>();
  for (const s of steps) {
    const d = durationMs(s);
    if (s.app == null || d == null) continue; // unknown stays out, not guessed
    ms.set(s.app, (ms.get(s.app) ?? 0) + d);
  }
  const total = [...ms.values()].reduce((a, b) => a + b, 0);
  return [...ms].map(([app, t]) => ({ app, ms: t, percent: total ? Math.round((t / total) * 100) : 0 }));
}

/** The words on the arc from the cause to the critical step. */
export function arcLabel(failure: Label["failure"], steps: number): string {
  const n = `${steps} ${steps === 1 ? "step" : "steps"}`;
  return failure === "state_drift" ? `Forgotten for ${n}` : `Caused ${n} earlier`;
}
