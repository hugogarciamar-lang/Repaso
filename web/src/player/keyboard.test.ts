import { expect, it } from "vitest";
import { commandFor } from "./keyboard";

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
