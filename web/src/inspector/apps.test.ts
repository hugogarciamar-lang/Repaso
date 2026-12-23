import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { Step } from "../api/types";
import { appsOf } from "./apps";

const read = (run: string) =>
  readFileSync(new URL(`../../../samples/${run}/steps.jsonl`, import.meta.url), "utf8")
    .split("\n").filter(Boolean).map((l) => JSON.parse(l) as Step);

it("gives the sample 41 minutes, Mail 47% of them and Accounts 53%", () => {
  const apps = appsOf(read("sample_run"));
  expect(apps.totalMs).toBe(41 * 60_000);
  expect(apps.rows.map((r) => [r.app, r.percent])).toEqual([["Mail", 47], ["Accounts", 53]]);
  expect(apps.rows.reduce((a, r) => a + r.steps, 0)).toBe(318);
  expect(apps.unknown).toBe(0);
});

it("invents nothing for a run with no apps or times", () => {
  const apps = appsOf(read("bare_run"));
  expect(apps).toEqual({ rows: [], totalMs: null, unknown: 12 });
});

it("counts steps but splits no time when apps have no times", () => {
  const steps = read("sample_run").slice(0, 3).map((s) => ({ ...s, t_start_ms: null, t_end_ms: null }));
  const apps = appsOf(steps);
  expect(apps.totalMs).toBeNull();
  expect(apps.rows).toEqual([{ app: "Mail", steps: 3, ms: null, percent: null }]);
});
