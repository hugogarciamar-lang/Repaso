// The top bar: the run, the workspaces, and the run's own result.
import type { Run } from "./api/types";
import { useWorkspace, type View } from "./workspace/store";

const VIEWS: { id: View; name: string; key?: string }[] = [
  { id: "review", name: "Review", key: "1" },
  { id: "map", name: "Map", key: "2" },
  { id: "export", name: "Export" },
];

export function TopBar({ run, onToggleLeft }: { run: Run; onToggleLeft: () => void }) {
  const view = useWorkspace((s) => s.view);
  const setView = useWorkspace((s) => s.setView);
  const failed = run.checkpoints.filter((c) => !c.passed).length;
  const total = run.checkpoints.length;
  return (
    <header className="topbar">
      <div className="topbar-side">
        <button type="button" className="left-toggle" onClick={onToggleLeft}
          title="Show or hide the steps and frames (\)">
          Steps
        </button>
        <a href="/" className="product" title="All runs">Repaso</a>
        <h1 className="task" title={run.task}>{run.task}</h1>
      </div>
      <nav className="views" role="tablist" aria-label="Workspaces">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={view === v.id}
            title={v.key ? `${v.name} (${v.key})` : v.name} onClick={() => setView(v.id)}>
            {v.name}
          </button>
        ))}
      </nav>
      <div className="topbar-side end">
        {total > 0 && (failed > 0 ? (
          <span className="checks"><span className="fail-dot" aria-hidden="true" />
            {failed} of {total} checks failed</span>
        ) : (
          <span className="checks">{total} of {total} checks passed</span>
        ))}
      </div>
    </header>
  );
}
