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

/** "28:35", or "1:02:03" past an hour. */
export function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** Time from the start of the run to the start of this step, or null when
 *  either wasn't recorded. */
export function elapsedMs(steps: Step[], step: Step): number | null {
  const start = steps[0]?.t_start_ms;
  if (start == null || step.t_start_ms == null) return null;
  return step.t_start_ms - start;
}
