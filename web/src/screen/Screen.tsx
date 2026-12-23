// The Screen panel: the recorded screen, before the action by default, with the
// agent's pointer where the action lands, and the transport under it. Run
// images are only ever shown as <img>, never as HTML.
import { useLayoutEffect, useRef, useState } from "react";
import { blobUrl } from "../api/client";
import type { Step } from "../api/types";
import { clock, elapsedMs } from "../format";
import { nearestFailure } from "../player/keyboard";
import { usePlayer } from "../player/store";
import { Panel } from "../workspace/Panel";
import { fit } from "./fit";

const PADDING = 16;

interface Props {
  runId: string;
  steps: Step[];
  step: Step;
  failures: number[]; // indices of failure steps
}

export function ScreenPanel({ runId, steps, step, failures }: Props) {
  const showAfter = usePlayer((s) => s.showAfter) && step.after !== null;
  const obs = showAfter && step.after ? step.after : step.before;
  return (
    <Panel id="screen" as="main" label="Screen"
      title={<>
        <h2>Screen</h2>
        {step.window_title && <span className="panel-sub" title={step.window_title}>{step.window_title}</span>}
      </>}
      aside={`${obs.width} × ${obs.height}`}>
      <Stage runId={runId} step={step} showAfter={showAfter} />
      <Transport steps={steps} step={step} failures={failures} />
    </Panel>
  );
}

function Stage({ runId, step, showAfter }: { runId: string; step: Step; showAfter: boolean }) {
  const area = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const obs = showAfter && step.after ? step.after : step.before;

  useLayoutEffect(() => {
    const node = area.current;
    if (!node) return;
    const measure = () =>
      setSpace({ width: node.clientWidth - 2 * PADDING, height: node.clientHeight - 2 * PADDING });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const size = fit(obs, space);
  const { x, y } = step.action;
  const pointer =
    x != null && y != null
      ? { left: (x / obs.width) * size.width, top: (y / obs.height) * size.height }
      : null;

  return (
    <div className="stage" ref={area}>
      <div className="screen" style={{ width: size.width, height: size.height }}>
        <img
          src={blobUrl(runId, obs.image)}
          alt={`Screen ${showAfter ? "after" : "before"} step ${step.index}`}
          width={size.width}
          height={size.height}
          draggable={false}
        />
        {pointer && (
          <svg className="agent-pointer" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"
            style={{ transform: `translate(${pointer.left - 3}px, ${pointer.top - 2}px)` }}>
            <path d="M3 2v16l4.4-4 3 6.5 2.9-1.3-3-6.3H17z" fill="#000" stroke="#fff" strokeWidth="1.4" />
          </svg>
        )}
      </div>
    </div>
  );
}

function Transport({ steps, step, failures }: Omit<Props, "runId">) {
  const { index, count, playing, showAfter, go, move, togglePlay, setShowAfter } = usePlayer();
  const elapsed = elapsedMs(steps, step);
  const before = nearestFailure(failures, index, -1);
  const after = nearestFailure(failures, index, 1);
  return (
    <div className="transport">
      <div className="transport-side">
        {elapsed !== null && <span className="time">{clock(elapsed)}</span>}
        <span className="muted-3">Step {step.index}</span>
      </div>
      <div className="transport-buttons">
        <IconButton label="Previous failure" keyHint="[" disabled={before === null}
          onClick={() => before !== null && go(before)} d="M12 4L8 8l4 4M7 4L3 8l4 4" />
        <IconButton label="Previous step" keyHint="←" disabled={index === 0}
          onClick={() => move(-1)} d="M11 4L6 8l5 4zM4.5 4v8" />
        <IconButton label={playing ? "Pause" : "Play"} keyHint="Space" onClick={togglePlay}
          d={playing ? "M5 3.5v9M11 3.5v9" : "M5 3.5l7.5 4.5L5 12.5z"} />
        <IconButton label="Next step" keyHint="→" disabled={index === count - 1}
          onClick={() => move(1)} d="M5 4l5 4-5 4zM11.5 4v8" />
        <IconButton label="Next failure" keyHint="]" disabled={after === null}
          onClick={() => after !== null && go(after)} d="M4 4l4 4-4 4M9 4l4 4-4 4" />
      </div>
      <div className="transport-side end">
        <div className="segmented" role="group" aria-label="Screen">
          <button type="button" aria-pressed={!showAfter || !step.after}
            onClick={() => setShowAfter(false)}>
            Before
          </button>
          <button type="button" aria-pressed={showAfter && step.after !== null}
            onClick={() => setShowAfter(true)} disabled={!step.after}
            title={step.after ? "Show the screen after the action" : "No screen was recorded after this step"}>
            After
          </button>
        </div>
      </div>
    </div>
  );
}

interface IconButtonProps {
  label: string;
  keyHint: string;
  d: string;
  disabled?: boolean;
  onClick: () => void;
}

function IconButton({ label, keyHint, d, disabled, onClick }: IconButtonProps) {
  return (
    <button type="button" className="icon" onClick={onClick} disabled={disabled}
      aria-label={label} title={`${label} (${keyHint})`}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <path d={d} />
      </svg>
    </button>
  );
}
