import { useEffect, useState } from "react";
import { useRun, useSteps } from "./api/client";
import { Message } from "./Message";
import { usePlayer } from "./player/store";
import { TopBar } from "./TopBar";

/** The step in the address (?step=218), counted from 1, or null. */
function stepFromAddress(): number | null {
  const n = Number(new URLSearchParams(window.location.search).get("step"));
  return Number.isInteger(n) && n >= 1 ? n : null;
}

export function ReplayPage({ runId }: { runId: string }) {
  const run = useRun(runId);
  const steps = useSteps(runId);
  const [stepsOpen, setStepsOpen] = useState(false);
  const count = steps.data?.length ?? 0;
  const index = usePlayer((s) => s.index);
  const reset = usePlayer((s) => s.reset);

  useEffect(() => {
    if (count > 0) reset(count, (stepFromAddress() ?? 1) - 1);
  }, [runId, count, reset]);

  // Keep the step in the address, so a reload or a shared link lands on it.
  useEffect(() => {
    if (count === 0) return;
    const url = new URL(window.location.href);
    url.searchParams.set("step", String(index + 1));
    window.history.replaceState(null, "", url);
  }, [index, count]);

  if (run.isPending || steps.isPending) return <Message title="Loading the run" />;
  if (run.isError) return <Message title="This run can't be opened">{run.error.message}</Message>;
  if (steps.isError)
    return <Message title="This run's steps can't be read">{steps.error.message}</Message>;
  if (steps.data.length === 0)
    return <Message title="This run has no steps">Import it again, then open it.</Message>;

  return (
    <div className={stepsOpen ? "replay steps-open" : "replay"}>
      <TopBar run={run.data.run} onToggleSteps={() => setStepsOpen((o) => !o)} />
      <nav className="steps" aria-label="Steps" />
      <main className="stage" />
      <aside className="inspector" aria-label="Step details" />
      <section className="timeline" aria-label="Timeline" />
    </div>
  );
}
