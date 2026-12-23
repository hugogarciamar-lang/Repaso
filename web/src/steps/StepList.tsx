// The Steps panel. Phases fold; the one holding the current step opens by
// itself. TanStack Virtual keeps only the rows in view on the page, so a
// 500-step run costs the same as a 20-step one.
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Phase, Step } from "../api/types";
import { durationMs, seconds } from "../format";
import { usePlayer } from "../player/store";
import { Panel } from "../workspace/Panel";
import { buildRows, matches, phaseOpen, phasesOf, type Folds } from "./rows";

const PHASE_ROW = 26;
const STEP_ROW = 25;
const STOP_FOLLOWING_MS = 1500; // after the person scrolls, leave the list alone this long

interface Props {
  steps: Step[];
  phases: Phase[];
  critical: number | null; // index of the critical step, from 0
}

export function StepsPanel({ steps, phases, critical }: Props) {
  const [finding, setFinding] = useState(false);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (finding) input.current?.focus();
  }, [finding]);

  const close = () => {
    setQuery("");
    setFinding(false);
  };

  return (
    <Panel id="steps" as="nav" label="Steps" title={<h2>Steps</h2>}
      aside={
        <button type="button" className="icon small" aria-label="Find a step"
          aria-expanded={finding} title="Find a step by number or words"
          onClick={() => (finding ? close() : setFinding(true))}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <circle cx="6" cy="6" r="4" />
            <path d="M9 9l3 3" />
          </svg>
        </button>
      }>
      {finding && (
        <Find inputRef={input} query={query} setQuery={setQuery} steps={steps} onClose={close} />
      )}
      <StepRows steps={steps} phases={phases} critical={critical} query={query} />
    </Panel>
  );
}

interface FindProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  query: string;
  setQuery: (q: string) => void;
  steps: Step[];
  onClose: () => void;
}

function Find({ inputRef, query, setQuery, steps, onClose }: FindProps) {
  const go = usePlayer((s) => s.go);
  const found = useMemo(() => steps.filter((s) => matches(s, query)), [steps, query]);
  return (
    <div className="find">
      <input ref={inputRef} type="search" placeholder="Number or words"
        aria-label="Find a step by number or words" value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && found[0]) go(found[0].index - 1);
          if (e.key === "Escape") onClose();
        }} />
      <span className="count">{query ? `${found.length} of ${steps.length}` : ""}</span>
    </div>
  );
}

function StepRows({ steps, phases, critical, query }: Props & { query: string }) {
  const index = usePlayer((s) => s.index);
  const go = usePlayer((s) => s.go);
  const [folds, setFolds] = useState<Folds>({});
  const current = steps[index]?.index ?? 1;
  const ordered = useMemo(() => phasesOf(steps, phases), [steps, phases]);
  const rows = useMemo(
    () => buildRows(steps, ordered, query, (p) => phaseOpen(folds, p, current)),
    [steps, ordered, query, folds, current],
  );
  const scroller = useRef<HTMLDivElement>(null);
  const scrolledAt = useRef(0);
  // A hidden list has no height. When it shows again, it follows the player.
  const [shown, setShown] = useState(false);
  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setShown(node.clientHeight > 0));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const list = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: (i) => (rows[i]?.kind === "phase" ? PHASE_ROW : STEP_ROW),
    overscan: 12,
  });

  // Follow the player: keep the current step in the middle, unless the person
  // has just scrolled the list themselves.
  useEffect(() => {
    if (!shown || Date.now() - scrolledAt.current < STOP_FOLLOWING_MS) return;
    const row = rows.findIndex((r) => r.kind === "step" && r.index === index);
    if (row >= 0) list.scrollToIndex(row, { align: "center" });
  }, [index, rows, list, shown]);

  const personScrolled = () => (scrolledAt.current = Date.now());
  const toggle = (first: number, open: boolean) => setFolds((f) => ({ ...f, [first]: !open }));

  // The header of the open phase at the top of the view stays pinned there.
  const topRow = list.getVirtualItems().find((item) => item.end > (list.scrollOffset ?? 0))?.index ?? 0;
  const pinned = rows.slice(0, topRow + 1).findLast((r) => r.kind === "phase");
  const pinnedRow = pinned ? rows.indexOf(pinned) : -1;

  return (
    <div className="step-scroller" ref={scroller}
      onWheel={personScrolled} onTouchMove={personScrolled} onPointerDown={personScrolled}>
      {rows.length === 0 && <p className="no-match">No step matches “{query}”.</p>}
      {pinned?.kind === "phase" && pinned.open && pinnedRow < topRow && (
        <PhaseRow className="phase-row pinned" row={pinned} tabIndex={-1}
          onToggle={() => toggle(pinned.first, pinned.open)} />
      )}
      <div style={{ height: list.getTotalSize(), position: "relative" }}>
        {list.getVirtualItems().map((item) => {
          const row = rows[item.index]!;
          const style = { transform: `translateY(${item.start}px)`, height: item.size };
          if (row.kind === "phase")
            return (
              <PhaseRow key={item.key} className="phase-row" style={style} row={row}
                onToggle={() => toggle(row.first, row.open)} />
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
  );
}

type PhaseRowData = Extract<ReturnType<typeof buildRows>[number], { kind: "phase" }>;

interface PhaseRowProps {
  row: PhaseRowData;
  className: string;
  style?: React.CSSProperties;
  tabIndex?: number;
  onToggle: () => void;
}

function PhaseRow({ row, className, style, tabIndex, onToggle }: PhaseRowProps) {
  return (
    <button type="button" className={className} style={style} tabIndex={tabIndex}
      aria-expanded={row.open} onClick={onToggle}>
      <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
        <path d={row.open ? "M1.5 2.5L4 5.5l2.5-3" : "M2.5 1.5L5.5 4l-3 2.5"} />
      </svg>
      <span className="grow">{row.name}</span>
      <span className="dim">
        {row.first} to {row.last}
      </span>
    </button>
  );
}
