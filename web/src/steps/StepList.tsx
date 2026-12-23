// The step list. TanStack Virtual keeps only the rows in view on the page, so a
// 500-step run costs the same as a 20-step one.
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Phase, Step } from "../api/types";
import { durationMs, seconds } from "../format";
import { usePlayer } from "../player/store";
import { buildRows, matches } from "./rows";

const PHASE_ROW = 36;
const STEP_ROW = 32;
const STOP_FOLLOWING_MS = 1500; // after the person scrolls, leave the list alone this long

interface Props {
  steps: Step[];
  phases: Phase[];
  critical: number | null; // index of the critical step, from 0
}

export function StepList({ steps, phases, critical }: Props) {
  const { index, go } = usePlayer();
  const [query, setQuery] = useState("");
  const rows = useMemo(() => buildRows(steps, phases, query), [steps, phases, query]);
  const found = useMemo(() => steps.filter((s) => matches(s, query)), [steps, query]);
  const scroller = useRef<HTMLDivElement>(null);
  const scrolledAt = useRef(0);

  const list = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: (i) => (rows[i]?.kind === "phase" ? PHASE_ROW : STEP_ROW),
    overscan: 12,
  });

  // Follow the player: keep the current step in the middle, unless the person
  // has just scrolled the list themselves.
  useEffect(() => {
    if (Date.now() - scrolledAt.current < STOP_FOLLOWING_MS) return;
    const row = rows.findIndex((r) => r.kind === "step" && r.index === index);
    if (row >= 0) list.scrollToIndex(row, { align: "center" });
  }, [index, rows, list]);

  const personScrolled = () => (scrolledAt.current = Date.now());

  // The header of the phase at the top of the view stays pinned there.
  const topRow = list.getVirtualItems().find((item) => item.end > list.scrollOffset!)?.index ?? 0;
  const pinned = rows.slice(0, topRow + 1).findLast((r) => r.kind === "phase");

  return (
    <>
      <div className="find">
        <svg width="15" height="15" viewBox="0 0 15 15" aria-hidden="true">
          <circle cx="6.5" cy="6.5" r="4.75" />
          <path d="M10 10l3.5 3.5" />
        </svg>
        <input
          type="search"
          placeholder="Find a step"
          aria-label="Find a step by number or words"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && found[0]) go(found[0].index - 1);
            if (e.key === "Escape") setQuery("");
          }}
        />
        <span className="count">{query ? `${found.length} of ${steps.length}` : steps.length}</span>
      </div>
      <div className="step-scroller" ref={scroller}
        onWheel={personScrolled} onTouchMove={personScrolled} onPointerDown={personScrolled}>
        {rows.length === 0 && <p className="no-match">No step matches “{query}”.</p>}
        {pinned?.kind === "phase" && (
          <div className="phase-row pinned" aria-hidden="true">
            <span className="grow">{pinned.name}</span>
            <span className="dim">
              {pinned.first} to {pinned.last}
            </span>
          </div>
        )}
        <div style={{ height: list.getTotalSize(), position: "relative" }}>
          {list.getVirtualItems().map((item) => {
            const row = rows[item.index]!;
            const style = { transform: `translateY(${item.start}px)`, height: item.size };
            if (row.kind === "phase")
              return (
                <div key={item.key} className="phase-row" style={style}>
                  <span className="grow">{row.name}</span>
                  <span className="dim">
                    {row.first} to {row.last}
                  </span>
                </div>
              );
            const step = steps[row.index]!;
            const classes = ["step-row"];
            if (row.index === index) classes.push("current");
            if (row.index === critical) classes.push("critical");
            if (critical !== null && row.index > critical) classes.push("after-critical");
            return (
              <button key={item.key} type="button" className={classes.join(" ")} style={style}
                aria-current={row.index === index ? "step" : undefined}
                onClick={() => go(row.index)}>
                <span className="num">{step.index}</span>
                <span className="grow">{step.summary}</span>
                <span className="dur">{seconds(durationMs(step))}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
