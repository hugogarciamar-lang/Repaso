import { expect, it } from "vitest";
import type { Element } from "../api/types";
import { sourceLine } from "./source";

const el = (source: Element["source"]): Element => ({
  id: "x", id_is_stable: true, role: "button", name: "Hold", value: null, state: [],
  bbox: [0, 0, 1, 1], source,
});

it("names where the elements came from", () => {
  expect(sourceLine([el("a11y"), el("a11y")])).toBe("From accessibility tree");
  expect(sourceLine([el("dom")])).toBe("From page structure");
  expect(sourceLine([el("vision")])).toBe("Detected from image");
});

it("says so when there is no element data", () => {
  expect(sourceLine(null)).toBe("No element data for this step");
});
