// Step details: what the agent was thinking, what the edits say about the
// step, and the apps the run used. The panel's header names the step.
// Everything from the run is rendered as text, never as HTML.
import { useMemo } from "react";
import type { Correction, Label, Reasoning, RunDetail, Step } from "../api/types";
import { clock } from "../format";
import { usePlayer } from "../player/store";
import { APP_COLORS, appsOf } from "./apps";

const FAILURE: Record<NonNullable<Label["failure"]>, string> = {
  grounding: "Grounding",
  timing: "Timing",
  domain_knowledge: "Domain knowledge",
  verification: "Verification",
  state_drift: "State drift",
};

const WRITER: Record<Reasoning["source"], string> = {
  model: "Written by the model",
  human: "Written by a person",
  synthetic: "Made for the sample",
};

interface Props {
  step: Step;
  steps: Step[];
  detail: RunDetail;
}

export function StepDetails({ step, steps, detail }: Props) {
  const go = usePlayer((s) => s.go);
  const critical = detail.labels.find((l) => l.step === detail.critical) ?? null;
  const criticalStep = critical ? steps.find((s) => s.id === critical.step) : undefined;
  const causeStep = critical?.cause_step ? steps.find((s) => s.id === critical.cause_step) : undefined;
  const correction = detail.corrections.find((c) => c.step === step.id);

  return (
    <>
      <section className="panel-section">
        <div className="section-head">
          <h2>Reasoning</h2>
          {step.reasoning && <span className="muted">{WRITER[step.reasoning.source]}</span>}
        </div>
        <p className="body">{step.reasoning ? step.reasoning.text : "No reasoning was recorded for this step."}</p>
      </section>

      {critical && criticalStep?.id === step.id && (
        <section className="panel-section" aria-label="Failure">
          <div className="section-head">
            <h2>Failure</h2>
            {critical.failure && (
              <span className="muted">
                <span className="fail-dot" aria-hidden="true" />
                {FAILURE[critical.failure]}
              </span>
            )}
          </div>
          {critical.note && <p className="body">{critical.note}</p>}
          {causeStep && (
            <button type="button" className="evidence" onClick={() => go(causeStep.index - 1)}>
              <span className="muted">Cause</span>
              <span className="grow">{causeStep.summary}</span>
              <span className="muted">{causeStep.index}</span>
            </button>
          )}
        </section>
      )}

      {criticalStep && causeStep?.id === step.id && (
        <section className="panel-section">
          <p className="body">This step explains the failure at step {criticalStep.index}.</p>
          <button type="button" className="button" onClick={() => go(criticalStep.index - 1)}>
            Go to step {criticalStep.index}
          </button>
        </section>
      )}

      {correction && <CorrectionCard correction={correction} />}

      {criticalStep && step.index > criticalStep.index && (
        <section className="panel-section">
          <p className="body">This happened after the mistake, so it stays out of the export.</p>
        </section>
      )}

      <AppsSection steps={steps} />
    </>
  );
}

function AppsSection({ steps }: { steps: Step[] }) {
  const apps = useMemo(() => appsOf(steps), [steps]);
  const focusApp = usePlayer((s) => s.focusApp);
  const toggleApp = usePlayer((s) => s.toggleApp);
  const color = (i: number) => `var(${APP_COLORS[i] ?? "--color-text-3"})`;
  return (
    <section className="panel-section apps-section" aria-label="Apps">
      <div className="section-head">
        <h2>Apps</h2>
        {apps.totalMs !== null && <span className="muted-3">{clock(apps.totalMs)}</span>}
      </div>
      {apps.rows.length === 0 ? (
        <p className="body">This run doesn't say which app each step used.</p>
      ) : (
        <>
          {apps.totalMs !== null && apps.totalMs > 0 && (
            <div className="share-bar" aria-hidden="true">
              {apps.rows.map((r, i) => (
                <span key={r.app} style={{ flexGrow: r.ms ?? 0, background: color(i) }} />
              ))}
            </div>
          )}
          {apps.rows.map((r, i) => (
            <button key={r.app} type="button" className="app-row" aria-pressed={focusApp === r.app}
              title={focusApp === r.app ? "Show every app on the timeline" : "Dim the other apps on the timeline"}
              onClick={() => toggleApp(r.app)}>
              <span className="swatch" style={{ background: color(i) }} />
              <span className="grow">{r.app}</span>
              <span className="app-steps">{r.steps} {r.steps === 1 ? "step" : "steps"}</span>
              <span className="app-time">{r.ms !== null ? clock(r.ms) : ""}</span>
              <span className="app-share">{r.percent !== null ? `${r.percent}%` : ""}</span>
            </button>
          ))}
          {apps.totalMs === null && <p className="body">No times were recorded, so time isn't split by app.</p>}
          {apps.unknown > 0 && (
            <p className="body">
              {apps.unknown} {apps.unknown === 1 ? "step doesn't" : "steps don't"} say which app.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function CorrectionCard({ correction }: { correction: Correction }) {
  const { action, rationale } = correction;
  return (
    <section className="panel-section" aria-label="Correction">
      <div className="section-head">
        <h2>Correction</h2>
        <span className="muted">{WRITER[rationale.source]}</span>
      </div>
      <p className="body">
        {action.type.replace("_", " ")}
        {action.target && (
          <>
            {" "}
            <code className="element-id">{action.target}</code>
          </>
        )}
      </p>
      <p className="body">{rationale.text}</p>
    </section>
  );
}
