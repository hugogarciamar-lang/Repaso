// What the hint line at the bottom says. Plain functions, so the words can be
// tested without a browser.
import type { Element } from "../api/types";

interface Now {
  index: number; // current step, from 0
  critical: number | null; // the critical step, from 0
  playing: boolean;
}

/** The left side: what the person can do now. */
export function hintFor({ index, critical, playing }: Now): string {
  if (playing) return "Playing. Space pauses.";
  if (critical !== null && index === critical)
    return "This step broke the run. [ and ] move between failures.";
  if (critical !== null && index > critical)
    return "This step came after the mistake, so it stays out of the export. F goes to the failure.";
  const keys = "← and → move a step, Shift for 10. Space plays.";
  return critical !== null ? `${keys} F goes to the failure.` : keys;
}

const NAMES: Record<Element["source"], string> = {
  dom: "page structure",
  a11y: "accessibility tree",
  vision: "detection in the image",
  synthetic: "elements made for the sample",
};

/** Where the current screen's elements come from (rule 4). runHasElements is
 *  false when no step of the run has an element list. */
export function elementSource(elements: Element[] | null, runHasElements: boolean): string {
  if (!runHasElements) return "This run has no element data";
  if (elements === null) return "No element data for this step";
  const sources = [...new Set(elements.map((e) => e.source))];
  if (sources.length === 0) return "No elements recorded on this screen";
  return `Elements from ${sources.map((s) => NAMES[s]).join(" and ")}`;
}

/** Where the run itself comes from. */
export function runOrigin(source: string): string {
  return source === "sample_generator" ? "Sample run, invented data" : `Imported from ${source}`;
}
