import { expect, it } from "vitest";
import { fit } from "./fit";

it("keeps the screen's proportions in a wide space", () => {
  expect(fit({ width: 1280, height: 800 }, { width: 1000, height: 400 })).toEqual({ width: 640, height: 400 });
});

it("keeps the screen's proportions in a tall space", () => {
  expect(fit({ width: 1280, height: 800 }, { width: 640, height: 900 })).toEqual({ width: 640, height: 400 });
});

it("shows nothing before the space is measured", () => {
  expect(fit({ width: 1280, height: 800 }, { width: 0, height: 0 })).toEqual({ width: 0, height: 0 });
});
