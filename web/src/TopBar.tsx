import type { Run } from "./api/types";

export function TopBar({ run, onToggleSteps }: { run: Run; onToggleSteps: () => void }) {
  const passed = run.checkpoints.filter((c) => c.passed).length;
  return (
    <header className="topbar">
      <button type="button" className="button steps-toggle" onClick={onToggleSteps}>
        Steps
      </button>
      <a href="/" className="crumb">
        Runs
      </a>
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <path d="M3.5 2l3 3-3 3" fill="none" stroke="var(--color-text-3)" strokeWidth="1.2"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <h1 className="task" title={run.task}>
        {run.task}
      </h1>
      {run.checkpoints.length > 0 && (
        <span className="checks">
          {passed} of {run.checkpoints.length} checks passed
        </span>
      )}
    </header>
  );
}
