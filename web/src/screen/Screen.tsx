// The recorded screen: before the action by default, with the agent's pointer
// where the action lands. Run images are only ever shown as <img>, never as HTML.
import { useLayoutEffect, useRef, useState } from "react";
import { blobUrl, useElements } from "../api/client";
import type { Step } from "../api/types";
import { usePlayer } from "../player/store";
import { fit } from "./fit";
import { sourceLine } from "./source";

const CONTROLS = 28 + 14; // controls row and the gap above it
const PADDING = 16;

export function Screen({ runId, step }: { runId: string; step: Step }) {
  const area = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const showAfter = usePlayer((s) => s.showAfter) && step.after !== null;
  const obs = showAfter && step.after ? step.after : step.before;
  const elements = useElements(runId, obs.elements);

  useLayoutEffect(() => {
    const node = area.current;
    if (!node) return;
    const measure = () =>
      setSpace({
        width: node.clientWidth - 2 * PADDING,
        height: node.clientHeight - 2 * PADDING - CONTROLS,
      });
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
    <div className="screen-area" ref={area}>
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
      <Controls step={step} width={size.width}
        source={elements.isSuccess ? sourceLine(elements.data) : ""} />
    </div>
  );
}

function Controls({ step, width, source }: { step: Step; width: number; source: string }) {
  const { index, count, playing, showAfter, move, togglePlay, setShowAfter } = usePlayer();
  return (
    <div className="controls" style={{ width }}>
      <button type="button" className="icon" onClick={() => move(-1)} disabled={index === 0}
        aria-label="Previous step" title="Previous step (←)">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M11.5 4L6.5 8l5 4zM4.5 4v8" />
        </svg>
      </button>
      <button type="button" className="icon" onClick={togglePlay}
        aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause (Space)" : "Play (Space)"}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d={playing ? "M5 3.5v9M11 3.5v9" : "M5 3.5l7.5 4.5L5 12.5z"} />
        </svg>
      </button>
      <button type="button" className="icon" onClick={() => move(1)} disabled={index === count - 1}
        aria-label="Next step" title="Next step (→)">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4.5 4l5 4-5 4zM11.5 4v8" />
        </svg>
      </button>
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
      <span className="source">{source}</span>
    </div>
  );
}
