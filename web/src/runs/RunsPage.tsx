// A plain list of the runs in the index. The real runs page comes in M6.
import { useRuns } from "../api/client";
import { Message } from "../Message";

export function RunsPage() {
  const runs = useRuns();
  if (runs.isPending) return <Message title="Loading runs" />;
  if (runs.isError) return <Message title="Runs can't be listed">{runs.error.message}</Message>;
  if (runs.data.length === 0)
    return (
      <Message title="No runs yet">
        Open one from the backend folder: <code>uv run replay open ../samples/sample_run</code>
      </Message>
    );
  return (
    <main className="runs">
      <h1>Runs</h1>
      <ul>
        {runs.data.map((r) => (
          <li key={r.id}>
            <a href={`/runs/${encodeURIComponent(r.id)}`}>{r.task}</a>
            <span>{r.step_count} steps</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
