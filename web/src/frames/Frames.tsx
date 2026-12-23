// The Frames panel: every screenshot as a small picture, 3 across, following
// the current step. TanStack Virtual keeps only the rows in view on the page,
// and the pictures are the server's 240px thumbnails.
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { thumbUrl } from "../api/client";
import type { Step } from "../api/types";
import { usePlayer } from "../player/store";
import { Panel } from "../workspace/Panel";
import { COLUMNS, GAP_X, PAD_TOP, PAD_X, frameGrid, rowOf } from "./grid";

const STOP_FOLLOWING_MS = 1500; // after the person scrolls, leave the frames alone this long

interface Props {
  runId: string;
  steps: Step[];
  critical: number | null; // index of the critical step, from 0
}

export function FramesPanel({ runId, steps, critical }: Props) {
  return (
    <Panel id="frames" label="Frames" title={<h2>Frames</h2>} aside={steps.length}>
      <FrameGrid runId={runId} steps={steps} critical={critical} />
    </Panel>
  );
}

function FrameGrid({ runId, steps, critical }: Props) {
  const index = usePlayer((s) => s.index);
  const go = usePlayer((s) => s.go);
  const scroller = useRef<HTMLDivElement>(null);
  const scrolledAt = useRef(0);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setWidth(node.clientWidth));
    observer.observe(node);
    setWidth(node.clientWidth);
    return () => observer.disconnect();
  }, []);

  const grid = frameGrid(steps.length, width, steps[0]?.before ?? { width: 0, height: 0 });
  const rows = useVirtualizer({
    count: grid.rows,
    getScrollElement: () => scroller.current,
    estimateSize: () => grid.rowHeight,
    paddingStart: PAD_TOP,
    overscan: 3,
  });

  // A new width changes every row's height.
  useEffect(() => rows.measure(), [grid.rowHeight, rows]);

  useEffect(() => {
    if (Date.now() - scrolledAt.current < STOP_FOLLOWING_MS || grid.tileHeight === 0) return;
    rows.scrollToIndex(rowOf(index), { align: "center" });
  }, [index, rows, grid.tileHeight]);

  const personScrolled = () => (scrolledAt.current = Date.now());

  return (
    <div className="frames" ref={scroller}
      onWheel={personScrolled} onTouchMove={personScrolled} onPointerDown={personScrolled}>
      <div style={{ height: rows.getTotalSize(), position: "relative" }}>
        {grid.tileHeight > 0 && rows.getVirtualItems().map((row) => (
          <div key={row.key} className="frame-row"
            style={{ transform: `translateY(${row.start}px)`, height: grid.rowHeight, gap: GAP_X,
              paddingInline: PAD_X }}>
            {steps.slice(row.index * COLUMNS, row.index * COLUMNS + COLUMNS).map((step, k) => {
              const i = row.index * COLUMNS + k;
              const classes = ["frame"];
              if (i === index) classes.push("current");
              if (i === critical) classes.push("critical");
              return (
                <button key={step.id} type="button" className={classes.join(" ")}
                  style={{ width: grid.tileWidth }} aria-current={i === index ? "step" : undefined}
                  aria-label={`Step ${step.index}: ${step.summary}`} onClick={() => go(i)}>
                  <img src={thumbUrl(runId, step.before.image)} alt="" draggable={false}
                    width={grid.tileWidth} height={grid.tileHeight} />
                  <span>{step.index}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
