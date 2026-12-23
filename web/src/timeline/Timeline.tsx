// The timeline, laid out like a video editor: a ruler, a clip per phase with a
// filmstrip over the step bars, an app track and a playhead through all of them.
// One canvas draws bars, ticks, the arc and the app track, at most once per
// frame. Text, thumbnails and the playhead stay HTML.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { thumbUrl } from "../api/client";
import type { Label, Phase, Step } from "../api/types";
import { usePlayer } from "../player/store";
import {
  G, appShares, arcLabel, arcPeak, filmTiles, layoutTimeline, rulerTicks, stepAt, type Layout, type Tick,
} from "./layout";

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
    text2: v("--color-text-2"), text3: v("--color-text-3"), fail: v("--color-fail"),
    edge: v("--color-edge-strong"), line: v("--color-line"), apps: APP_COLORS.map(v),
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
  const ticks = useMemo(() => rulerTicks(layout, steps), [layout, steps]);
  const shares = useMemo(() => appShares(steps), [steps]);
  const appColor = useMemo(() => {
    const order = shares.map((s) => s.app);
    return (app: string | null) => (app == null ? -1 : order.indexOf(app));
  }, [shares]);

  // Thumbnails keep the screen's proportions at the filmstrip's height.
  const first = steps[0]?.before;
  const tileWidth = first && first.height > 0 ? Math.round((G.filmH * first.width) / first.height) : 0;
  const tiles = useMemo(
    () => layout.groups.map((g) => filmTiles(layout, g, tileWidth)),
    [layout, tileWidth],
  );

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
        draw(c, layout, steps, ticks, { index, hover, critical, cause, focusApp, appColor });
    });
    return () => cancelAnimationFrame(frame);
  }, [layout, steps, ticks, index, hover, critical, cause, focusApp, appColor, width]);

  const at = (e: React.PointerEvent) => {
    const rect = wrap.current!.getBoundingClientRect();
    return stepAt(layout, e.clientX - rect.left);
  };

  const center = (i: number) => (layout.x[i] ?? 0) + layout.barWidth / 2;
  const marked = (i: number) => i === critical || i === cause;
  const dim = (i: number) =>
    (focusApp !== null && steps[i]!.app !== focusApp && !marked(i)) ||
    (critical !== null && i > critical);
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

      <div className="tracks">
        <div className="track-names" aria-hidden="true">
          <span className="position" style={{ top: 0, height: G.rulerH }}>{step.index}</span>
          <span style={{ top: G.clipTop, height: G.filmH }}>Screens</span>
          <span style={{ top: G.clipTop + G.filmH, height: G.clipBottom - G.clipTop - G.filmH }}>Steps</span>
          <span style={{ top: G.clipBottom, height: G.height - G.clipBottom }}>Apps</span>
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

          {ticks.map((t) => t.label !== null && t.x < width - 24 && (
            <span key={t.i} className="tick-label" style={{ left: t.x + 4 }}>{t.label}</span>
          ))}

          {layout.groups.map((g, gi) => (
            <div key={g.first} className={gi === currentGroup ? "clip current" : "clip"}
              style={{ left: g.x - G.inset, width: g.width + 2 * G.inset, top: G.clipTop,
                height: G.clipBottom - G.clipTop }}>
              <div className="film" style={{ height: G.filmH }}>
                {tiles[gi]!.map((t) => (
                  <img key={t.x} src={thumbUrl(runId, steps[t.i]!.before.image)} alt=""
                    draggable={false} loading="lazy"
                    className={dim(t.i) ? "dim" : undefined}
                    style={{ left: t.x, width: tileWidth, height: G.filmH }} />
                ))}
              </div>
              <span className="clip-name">{g.name}</span>
            </div>
          ))}

          <canvas ref={canvas} />

          {arc && (
            <div className="arc-label" style={{ left: (center(cause) + center(critical)) / 2, top: arcPeak }}>
              {arcLabel(failure, critical - cause)}
            </div>
          )}

          <div className="playhead" style={{ left: center(index) }} aria-hidden="true" />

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

function draw(c: HTMLCanvasElement, layout: Layout, steps: Step[], ticks: Tick[], s: DrawState) {
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.round(layout.width * dpr);
  c.height = Math.round(G.height * dpr);
  c.style.width = `${layout.width}px`;
  c.style.height = `${G.height}px`;
  const ctx = c.getContext("2d")!;
  ctx.scale(dpr, dpr);
  const t = tokens();
  const marked = (i: number) => i === s.critical || i === s.cause;

  // The ruler: a line along its foot, tall ticks where there is a number.
  ctx.fillStyle = t.line;
  ctx.fillRect(0, G.rulerH - 1, layout.width, 1);
  for (const tick of ticks) {
    const h = tick.label !== null ? 8 : 4;
    ctx.fillStyle = tick.label !== null ? t.text3 : t.edge;
    ctx.fillRect(Math.round(tick.x), G.rulerH - 1 - h, 1, h);
  }

  // A faint line where the pointer is, through the clip.
  if (s.hover !== null && s.hover !== s.index) {
    ctx.fillStyle = t.text3;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(Math.round(layout.x[s.hover]! + layout.barWidth / 2), G.clipTop, 1, G.clipBottom - G.clipTop);
    ctx.globalAlpha = 1;
  }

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

    // The app track. A step with no app has none.
    const app = s.appColor(step.app);
    if (app >= 0) {
      ctx.fillStyle = t.apps[app] ?? t.text2;
      ctx.fillRect(x, G.appY, layout.slot + 0.5, G.appH);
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
}
