import type { Step } from "./api/types";

/** How long a step took, or null when the run didn't record it (rule 3). */
export function durationMs(step: Step): number | null {
  if (step.t_start_ms == null || step.t_end_ms == null) return null;
  return step.t_end_ms - step.t_start_ms;
}

/** "7.2s", or "" when the time is unknown: missing data stays empty. */
export function seconds(ms: number | null): string {
  return ms == null ? "" : `${(ms / 1000).toFixed(1)}s`;
}
