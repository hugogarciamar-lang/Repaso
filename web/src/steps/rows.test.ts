import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Run, Step } from "../api/types";
import { buildRows, phaseOpen } from "./rows";

const dir = new URL("../../../samples/sample_run/", import.meta.url);
const run = JSON.parse(readFileSync(new URL("run.json", dir), "utf8")) as Run;
const steps = readFileSync(new URL("steps.jsonl", dir), "utf8")
  .split("\n").filter(Boolean).map((l) => JSON.parse(l) as Step);

describe("the step list of the sample", () => {
  it("has a header for each phase and a row for each step", () => {
    const rows = buildRows(steps, run.phases);
    expect(rows.filter((r) => r.kind === "step")).toHaveLength(318);
    expect(rows.filter((r) => r.kind === "phase").map((r) => r.kind === "phase" && r.name))
      .toEqual(run.phases.map((p) => p.name));
  });

  it("finds a step by its number", () => {
    const rows = buildRows(steps, run.phases, "218");
    expect(rows).toEqual([
      { kind: "phase", name: "Process invoices", first: 81, last: 287, open: true },
      { kind: "step", index: 217 },
    ]);
  });

  it("finds steps by words in their summary, keeping their phase headers", () => {
    const rows = buildRows(steps, run.phases, "approve");
    const found = rows.filter((r) => r.kind === "step");
    expect(found.length).toBeGreaterThan(0);
    for (const r of found) expect(steps[r.index]!.summary.toLowerCase()).toContain("approve");
    expect(rows[0]!.kind).toBe("phase");
  });
});

describe("folding phases", () => {
  const current = 218; // step number
  const isOpen = (folds: Record<number, boolean>) => (p: { first: number; last: number }) =>
    phaseOpen(folds, p, current);

  it("opens only the phase that holds the current step, until the person chooses", () => {
    const rows = buildRows(steps, run.phases, "", isOpen({}));
    expect(rows.filter((r) => r.kind === "phase").map((r) => r.kind === "phase" && r.open))
      .toEqual([false, true, false]);
    const shown = rows.filter((r) => r.kind === "step").map((r) => r.kind === "step" && r.index + 1);
    expect(shown[0]).toBe(81);
    expect(shown.at(-1)).toBe(287);
  });

  it("keeps what the person folded or opened", () => {
    const rows = buildRows(steps, run.phases, "", isOpen({ 1: true, 81: false }));
    expect(rows.filter((r) => r.kind === "phase").map((r) => r.kind === "phase" && r.open))
      .toEqual([true, false, false]);
    expect(rows.filter((r) => r.kind === "step")).toHaveLength(80);
  });

  it("shows every match while finding, folded or not", () => {
    const rows = buildRows(steps, run.phases, "218", () => false);
    expect(rows.map((r) => r.kind)).toEqual(["phase", "step"]);
  });
});
