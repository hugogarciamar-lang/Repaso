import { useEffect, useMemo, type CSSProperties } from "react";
import { useRun, useSteps } from "./api/client";
import { StepDetails } from "./inspector/StepDetails";
import { Message } from "./Message";
import { NARROW, useKeyboard } from "./player/keyboard";
import { PLAY_MS, usePreload } from "./player/preload";
import { usePlayer } from "./player/store";
import { Screen } from "./screen/Screen";
import { StepList } from "./steps/StepList";
import { Timeline } from "./timeline/Timeline";
import { TopBar } from "./TopBar";
import { Divider } from "./workspace/Divider";
import { HintLine } from "./workspace/HintLine";
import { Later } from "./workspace/Later";
import { Panel } from "./workspace/Panel";
import { useWorkspace } from "./workspace/store";

/** The step in the address (?step=218), counted from 1, or null. */
function stepFromAddress(): number | null {
  const n = Number(new URLSearchParams(window.location.search).get("step"));
  return Number.isInteger(n) && n >= 1 ? n : null;
}

export function ReplayPage({ runId }: { runId: string }) {
  const run = useRun(runId);
  const steps = useSteps(runId);
  const ws = useWorkspace();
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
  const failures = useMemo(() => (critical >= 0 ? [critical] : []), [critical]);
  useKeyboard(failures);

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
  const crit = critical >= 0 ? critical : null;
  const classes = ["workspace"];
  if (ws.leftHidden) classes.push("left-hidden");
  if (ws.leftOpen) classes.push("left-open");
  const sizes = { "--left": `${ws.left}px`, "--right": `${ws.right}px`, "--lower": `${ws.lower}px` };
  return (
    <div className={classes.join(" ")} style={sizes as CSSProperties}>
      <TopBar run={run.data.run}
        onToggleLeft={() => ws.toggleLeft(window.matchMedia(NARROW).matches)} />
      {ws.view === "review" ? (
        <div className="panels" data-max={ws.maximized ?? undefined}>
          <Panel id="steps" as="nav" label="Steps" title={<h2>Steps</h2>}>
            <StepList steps={steps.data} phases={run.data.run.phases} critical={crit} />
          </Panel>
          <Panel id="screen" as="main" label="Screen" title={<h2>Screen</h2>}>
            <Screen runId={runId} step={step} />
          </Panel>
          <Panel id="details" as="aside" label="Step details" bodyClass="scroll"
            title={<h2 className="grow">{step.summary}</h2>} aside={`Step ${step.index}`}>
            <StepDetails step={step} steps={steps.data} detail={run.data} />
          </Panel>
          <Panel id="frames" label="Frames" title={<h2>Frames</h2>} aside={steps.data.length}>
            {null}
          </Panel>
          <Panel id="timeline" label="Timeline" title={<h2>Timeline</h2>} bodyClass="timeline">
            <Timeline runId={runId} steps={steps.data} phases={run.data.run.phases}
              critical={crit} cause={cause >= 0 ? cause : null}
              failure={label?.failure ?? null} />
          </Panel>
          <Divider which="left" />
          <Divider which="right" />
          <Divider which="lower" />
        </div>
      ) : (
        <Later view={ws.view} />
      )}
      <HintLine runId={runId} run={run.data.run} steps={steps.data} critical={crit} />
    </div>
  );
}
