import { expect, it } from "vitest";
import type { Element } from "../api/types";
import { elementSource, hintFor, runOrigin } from "./hint";

const el = (source: Element["source"]): Element => ({
  id: "x", id_is_stable: true, role: "button", name: "Hold", value: null, state: [],
  bbox: [0, 0, 1, 1], source,
});

it("names where the elements came from", () => {
  expect(elementSource([el("a11y"), el("a11y")], true)).toBe("Elements from accessibility tree");
  expect(elementSource([el("dom")], true)).toBe("Elements from page structure");
  expect(elementSource([el("dom"), el("vision")], true))
    .toBe("Elements from page structure and detection in the image");
});

it("says so when there is no element data, for the step or the whole run", () => {
  expect(elementSource(null, true)).toBe("No element data for this step");
  expect(elementSource(null, false)).toBe("This run has no element data");
});

it("offers F only when there is a failure to go to", () => {
  expect(hintFor({ index: 0, critical: null, playing: false })).not.toContain("F goes");
  expect(hintFor({ index: 0, critical: 217, playing: false })).toContain("F goes to the failure");
  expect(hintFor({ index: 217, critical: 217, playing: false })).toContain("broke the run");
  expect(hintFor({ index: 230, critical: 217, playing: false })).toContain("stays out of the export");
  expect(hintFor({ index: 5, critical: 217, playing: true })).toBe("Playing. Space pauses.");
});

it("says when a run is invented", () => {
  expect(runOrigin("sample_generator")).toBe("Sample run, invented data");
  expect(runOrigin("osworld")).toBe("Imported from osworld");
});
