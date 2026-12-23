import { useEffect, useState } from "react";
import { useRun, useSteps } from "./api/client";
import { StepDetails } from "./inspector/StepDetails";
import { Message } from "./Message";
import { useKeyboard } from "./player/keyboard";
import { PLAY_MS, usePreload } from "./player/preload";
import { usePlayer } from "./player/store";
import { Screen } from "./screen/Screen";
import { StepList } from "./steps/StepList";
import { Timeline } from "./timeline/Timeline";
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
  const showAfter = usePlayer((s) => s.showAfter);
  const playing = usePlayer((s) => s.playing);
  const reset = usePlayer((s) => s.reset);
  const move = usePlayer((s) => s.move);
  usePreload(runId, steps.data ?? [], index, showAfter);

  // The critical step and its cause, from the folded edits (rule 3).
  const label = run.data?.labels.find((l) => l.step === run.data?.critical) ?? null;
  const critical = steps.data?.findIndex((s) => s.id === run.data?.critical) ?? -1;
  const cause = steps.data?.findIndex((s) => s.id === label?.cause_step) ?? -1;
  useKeyboard(critical >= 0 ? critical : null);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => move(1), PLAY_MS);
    return () => window.clearInterval(timer);
  }, [playing, move]);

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

  const step = steps.data[index] ?? steps.data[0]!;
  return (
    <div className={stepsOpen ? "replay steps-open" : "replay"}>
      <TopBar run={run.data.run} onToggleSteps={() => setStepsOpen((o) => !o)} />
      <nav className="steps" aria-label="Steps">
        <StepList steps={steps.data} phases={run.data.run.phases}
          critical={critical >= 0 ? critical : null} />
      </nav>
      <main className="stage">
        <Screen runId={runId} step={step} />
      </main>
      <aside className="inspector" aria-label="Step details">
        <StepDetails step={step} steps={steps.data} detail={run.data} />
      </aside>
      <section className="timeline" aria-label="Timeline">
        <Timeline runId={runId} steps={steps.data} phases={run.data.run.phases}
          critical={critical >= 0 ? critical : null} cause={cause >= 0 ? cause : null}
          failure={label?.failure ?? null} />
      </section>
    </div>
  );
}
