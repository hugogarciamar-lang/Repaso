// The inspector: the step, what the agent was thinking, and what the edits say
// about it. Everything from the run is rendered as text, never as HTML.
import type { Correction, Label, Reasoning, RunDetail, Step } from "../api/types";
import { usePlayer } from "../player/store";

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
      <section className="panel-section head">
        <p className="muted">
          Step {step.index} of {steps.length}
        </p>
        <h2 className="step-title">{step.summary}</h2>
      </section>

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
    </>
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
