// The timeline: one canvas, redrawn at most once per frame. Bars and the arc are
// drawn; text (apps, phases, the arc's label, the preview) stays HTML.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { thumbUrl } from "../api/client";
import type { Label, Phase, Step } from "../api/types";
import { usePlayer } from "../player/store";
import { G, appShares, arcLabel, layoutTimeline, stepAt, type Layout } from "./layout";

interface Props {
  runId: string;
  steps: Step[];
  phases: Phase[];
  critical: number | null; // index of the critical step, from 0
  cause: number | null; // index of the step that caused it
  failure: Label["failure"];
}

const APP_COLORS = ["--color-app-1", "--color-app-2"];
const PREVIEW_WIDTH = 240;

function tokens() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return {
    bar: v("--color-bar"), after: v("--color-bar-after"), text: v("--color-text"),
    text2: v("--color-text-2"), fail: v("--color-fail"), apps: APP_COLORS.map(v),
  };
}

export function Timeline({ runId, steps, phases, critical, cause, failure }: Props) {
  const { index, go, focusApp, toggleApp } = usePlayer();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const dragging = useRef(false);

  const layout = useMemo(() => layoutTimeline(steps, phases, width), [steps, phases, width]);
  const shares = useMemo(() => appShares(steps), [steps]);
  const appColor = useMemo(() => {
    const order = shares.map((s) => s.app);
    return (app: string | null) => (app == null ? -1 : order.indexOf(app));
  }, [shares]);

  useLayoutEffect(() => {
    const node = wrap.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setWidth(node.clientWidth));
    observer.observe(node);
    setWidth(node.clientWidth);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const c = canvas.current;
      if (c && width > 0)
        draw(c, layout, steps, { index, hover, critical, cause, focusApp, appColor });
    });
    return () => cancelAnimationFrame(frame);
  }, [layout, steps, index, hover, critical, cause, focusApp, appColor, width]);

  const at = (e: React.PointerEvent) => {
    const rect = wrap.current!.getBoundingClientRect();
    return stepAt(layout, e.clientX - rect.left);
  };

  const center = (i: number) => (layout.x[i] ?? 0) + layout.barWidth / 2;
  const arc = critical !== null && cause !== null && cause < critical;
  const currentGroup = layout.groups.findIndex((g) => index >= g.first && index <= g.last);
  const shown = hover ?? null;
  const preview = shown !== null ? steps[shown] : undefined;
  const step = steps[index]!;

  return (
    <>
      <div className="apps">
        {shares.map((s, i) => (
          <button key={s.app} type="button" className="app" aria-pressed={focusApp === s.app}
            onClick={() => toggleApp(s.app)}
            title={focusApp === s.app ? "Show every app" : `Dim the other apps`}>
            <span className="swatch" style={{ background: `var(${APP_COLORS[i] ?? "--color-text-3"})` }} />
            {s.app} {s.percent}%
          </button>
        ))}
        <span className="hint">
          Arrow keys step, Shift for 10, Space plays{critical !== null ? ", F for failure" : ""}
        </span>
      </div>

      <div className="run-track" ref={wrap}
        role="slider" tabIndex={0} aria-label="Steps"
        aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1}
        aria-valuetext={`Step ${index + 1}: ${step.summary}`}
        onPointerDown={(e) => {
          const i = at(e);
          if (i === null) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          go(i);
        }}
        onPointerMove={(e) => {
          const i = at(e);
          setHover(i);
          if (dragging.current && i !== null) go(i);
        }}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onPointerLeave={() => setHover(null)}>
        <canvas ref={canvas} />
        {arc && (
          <div className="arc-label" style={{ left: (center(cause) + center(critical)) / 2 }}>
            {arcLabel(failure, critical - cause)}
          </div>
        )}
        {preview && (
          <div className="preview" aria-hidden="true"
            style={{ left: Math.max(0, Math.min(width - PREVIEW_WIDTH, center(shown!) - PREVIEW_WIDTH / 2)) }}>
            <img src={thumbUrl(runId, preview.before.image)} alt=""
              width={PREVIEW_WIDTH} height={Math.round((PREVIEW_WIDTH * preview.before.height) / preview.before.width)} />
            <p>
              <span className="muted">{preview.index}</span> {preview.summary}
            </p>
          </div>
        )}
      </div>

      <div className="phases">
        {layout.groups.map((g, i) => (
          <span key={g.first} className={i === currentGroup ? "current" : undefined}
            style={{ left: g.x, maxWidth: g.width }}>
            {g.name}
          </span>
        ))}
      </div>
    </>
  );
}

interface DrawState {
  index: number;
  hover: number | null;
  critical: number | null;
  cause: number | null;
  focusApp: string | null;
  appColor: (app: string | null) => number;
}

function draw(c: HTMLCanvasElement, layout: Layout, steps: Step[], s: DrawState) {
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.round(layout.width * dpr);
  c.height = Math.round(G.height * dpr);
  c.style.width = `${layout.width}px`;
  c.style.height = `${G.height}px`;
  const ctx = c.getContext("2d")!;
  ctx.scale(dpr, dpr);
  const t = tokens();
  const marked = (i: number) => i === s.critical || i === s.cause;

  steps.forEach((step, i) => {
    const x = layout.x[i]!;
    let h = layout.h[i]!;
    let color = s.critical !== null && i > s.critical ? t.after : t.bar;
    if (i === s.hover) color = t.text2;
    if (i === s.cause) [color, h] = [t.text, G.markBar];
    if (i === s.critical) [color, h] = [t.fail, G.markBar];
    if (i === s.index && !marked(i)) color = t.text;
    ctx.globalAlpha = s.focusApp && step.app !== s.focusApp && !marked(i) ? 0.25 : 1;
    ctx.fillStyle = color;
    ctx.fillRect(x, G.base - h, i === s.critical || i === s.cause ? Math.max(layout.barWidth, 3) : layout.barWidth, h);

    // The app line under the bars. A step with no app has none.
    const app = s.appColor(step.app);
    if (app >= 0) {
      ctx.fillStyle = t.apps[app] ?? t.text2;
      ctx.fillRect(x, G.appLineY, layout.slot + 0.5, G.appLineH);
    }
  });
  ctx.globalAlpha = 1;

  // The arc from the cause to the critical step.
  if (s.critical !== null && s.cause !== null && s.cause < s.critical) {
    const a = layout.x[s.cause]! + layout.barWidth / 2;
    const b = layout.x[s.critical]! + layout.barWidth / 2;
    ctx.strokeStyle = t.fail;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a, G.arcFoot);
    ctx.bezierCurveTo(a, G.arcTop, b, G.arcTop, b, G.arcFoot);
    ctx.stroke();
  }

  // Where the player is.
  const top = G.base - (marked(s.index) ? G.markBar : layout.h[s.index]!);
  ctx.fillStyle = t.text;
  ctx.beginPath();
  ctx.arc(layout.x[s.index]! + layout.barWidth / 2, top - 4, 5, 0, Math.PI * 2);
  ctx.fill();
}
