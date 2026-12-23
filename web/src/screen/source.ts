import type { Element } from "../api/types";

const NAMES: Record<Element["source"], string> = {
  dom: "page structure",
  a11y: "accessibility tree",
  vision: "detection in the image",
  synthetic: "elements made for the sample",
};

/** The line under the screen that says where hover data comes from (rule 4). */
export function sourceLine(elements: Element[] | null): string {
  if (elements === null) return "No element data for this step";
  const sources = [...new Set(elements.map((e) => e.source))];
  if (sources.length === 0) return "No elements recorded on this screen";
  if (sources.length === 1 && sources[0] === "vision") return "Detected from image";
  return `From ${sources.map((s) => NAMES[s]).join(" and ")}`;
}
