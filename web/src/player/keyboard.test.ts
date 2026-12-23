import { expect, it } from "vitest";
import { commandFor, nearestFailure } from "./keyboard";

const key = (k: string, mods: Partial<{ shiftKey: boolean; ctrlKey: boolean }> = {}) =>
  commandFor({ key: k, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...mods });

it("steps one at a time with the arrows, and ten with Shift", () => {
  expect(key("ArrowRight")).toEqual({ kind: "move", delta: 1 });
  expect(key("ArrowLeft")).toEqual({ kind: "move", delta: -1 });
  expect(key("ArrowRight", { shiftKey: true })).toEqual({ kind: "move", delta: 10 });
  expect(key("ArrowLeft", { shiftKey: true })).toEqual({ kind: "move", delta: -10 });
});

it("plays with Space and goes to the failure with F", () => {
  expect(key(" ")).toEqual({ kind: "play" });
  expect(key("f")).toEqual({ kind: "critical" });
  expect(key("F")).toEqual({ kind: "critical" });
});

it("leaves the browser's own shortcuts alone", () => {
  expect(key("f", { ctrlKey: true })).toBeNull();
  expect(key("ArrowLeft", { ctrlKey: true })).toBeNull();
  expect(key("a")).toBeNull();
});

it("moves between failures, hides the left panels and switches workspace", () => {
  expect(key("[")).toEqual({ kind: "failure", dir: -1 });
  expect(key("]")).toEqual({ kind: "failure", dir: 1 });
  expect(key("\\")).toEqual({ kind: "left" });
  expect(key("1")).toEqual({ kind: "view", view: "review" });
  expect(key("2")).toEqual({ kind: "view", view: "map" });
});

it("finds the nearest failure on either side, or none", () => {
  expect(nearestFailure([217], 10, 1)).toBe(217);
  expect(nearestFailure([217], 10, -1)).toBeNull();
  expect(nearestFailure([217], 217, 1)).toBeNull(); // already on it
  expect(nearestFailure([30, 217, 90], 100, -1)).toBe(90);
  expect(nearestFailure([], 5, 1)).toBeNull();
});
