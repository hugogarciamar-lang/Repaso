import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Run, Step } from "../api/types";
import { G, appShares, arcLabel, filmTiles, layoutTimeline, rulerTicks, stepAt } from "./layout";

const dir = new URL("../../../samples/sample_run/", import.meta.url);
const run = JSON.parse(readFileSync(new URL("run.json", dir), "utf8")) as Run;
const steps = readFileSync(new URL("steps.jsonl", dir), "utf8")
  .split("\n").filter(Boolean).map((l) => JSON.parse(l) as Step);

describe("the sample's timeline", () => {
  const layout = layoutTimeline(steps, run.phases, 1408);

  it("has a bar per step and a group per phase, filling the width inside the clips' edges", () => {
    expect(layout.x).toHaveLength(318);
    expect(layout.groups.map((g) => g.name)).toEqual(run.phases.map((p) => p.name));
    expect(layout.groups[0]!.x).toBeCloseTo(G.inset);
    const last = layout.groups.at(-1)!;
    expect(last.x + last.width).toBeCloseTo(1408 - G.inset);
  });

  it("numbers the ruler by step, never closer than the minimum gap", () => {
    for (const w of [1408, 804]) {
      const l = layoutTimeline(steps, run.phases, w);
      const numbered = rulerTicks(l, steps).filter((t) => t.label !== null);
      expect(numbered.length).toBeGreaterThan(3);
      numbered.forEach((t) => expect(t.label).toBe(steps[t.i]!.index));
      numbered.slice(1).forEach((t, k) => expect(t.x - numbered[k]!.x).toBeGreaterThanOrEqual(G.minLabelGap));
    }
  });

  it("fills each clip's filmstrip with screens from that phase only", () => {
    layout.groups.forEach((g) => {
      const tiles = filmTiles(layout, g, 58);
      expect(tiles.length * 58).toBeGreaterThanOrEqual(g.width + 2 * G.inset);
      tiles.forEach((t) => {
        expect(t.i).toBeGreaterThanOrEqual(g.first);
        expect(t.i).toBeLessThanOrEqual(g.last);
      });
      // Left to right, the screens never go back in time.
      tiles.slice(1).forEach((t, k) => expect(t.i).toBeGreaterThanOrEqual(tiles[k]!.i));
    });
  });

  it("leaves a gap between phases", () => {
    const [a, b] = layout.groups;
    expect(b!.x - (a!.x + a!.width)).toBeCloseTo(G.gap);
  });

  it("finds the step under every bar", () => {
    layout.x.forEach((x, i) => expect(stepAt(layout, x + layout.barWidth / 2)).toBe(i));
  });

  it("keeps bars between the shortest and the tallest", () => {
    for (const h of layout.h) {
      expect(h).toBeGreaterThanOrEqual(G.minBar);
      expect(h).toBeLessThanOrEqual(G.maxBar);
    }
  });

  it("gives Mail 47% of the time and Accounts 53%", () => {
    expect(appShares(steps).map((s) => [s.app, s.percent])).toEqual([["Mail", 47], ["Accounts", 53]]);
  });
});

it("draws a stub, not a guess, for a step with no recorded time", () => {
  const timed = steps.slice(0, 3);
  const untimed = { ...steps[3]!, t_start_ms: null, t_end_ms: null };
  const layout = layoutTimeline([...timed, untimed], [], 400);
  expect(layout.h[3]).toBe(G.unknownBar);
  expect(appShares([untimed])).toEqual([]);
});

it("words the arc by failure type", () => {
  expect(arcLabel("state_drift", 156)).toBe("Forgotten for 156 steps");
  expect(arcLabel("grounding", 156)).toBe("Caused 156 steps earlier");
  expect(arcLabel(null, 1)).toBe("Caused 1 step earlier");
});
