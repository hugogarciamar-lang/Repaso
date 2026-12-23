import { expect, it } from "vitest";
import { frameGrid, rowOf } from "./grid";

it("lays 318 frames 3 across at the picture's size", () => {
  // The panel is 272px wide in the picture, with 77 × 48 frames.
  const g = frameGrid(318, 272, { width: 1280, height: 800 });
  expect([g.tileWidth, g.tileHeight]).toEqual([77, 48]);
  expect(g.rows).toBe(106);
  expect(g.rowHeight).toBe(48 + 19 + 2);
});

it("finds the row of a step and handles a run shorter than a row", () => {
  expect([rowOf(0), rowOf(2), rowOf(3), rowOf(217)]).toEqual([0, 0, 1, 72]);
  expect(frameGrid(2, 272, { width: 1280, height: 800 }).rows).toBe(1);
  expect(frameGrid(0, 0, { width: 0, height: 0 }).tileHeight).toBe(0);
});
