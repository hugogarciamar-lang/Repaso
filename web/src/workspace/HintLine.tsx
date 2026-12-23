// The line at the bottom: what you can do now, and where the data comes from.
import { useElements } from "../api/client";
import type { Run, Step } from "../api/types";
import { usePlayer } from "../player/store";
import { elementSource, hintFor, runOrigin } from "./hint";

interface Props {
  runId: string;
  run: Run;
  steps: Step[];
  critical: number | null;
}

export function HintLine({ runId, run, steps, critical }: Props) {
  const index = usePlayer((s) => s.index);
  const playing = usePlayer((s) => s.playing);
  const showAfter = usePlayer((s) => s.showAfter);
  const step = steps[index] ?? steps[0]!;
  const obs = showAfter && step.after ? step.after : step.before;
  const elements = useElements(runId, obs.elements);
  const runHasElements = steps.some((s) => s.before.elements !== null);
  return (
    <footer className="hint-line">
      <span className="grow" aria-live="polite">{hintFor({ index, critical, playing })}</span>
      <span>{elements.isSuccess || !runHasElements
        ? elementSource(elements.data ?? null, runHasElements) : ""}</span>
      <span>{runOrigin(run.source)}</span>
    </footer>
  );
}
