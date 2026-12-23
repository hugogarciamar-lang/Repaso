// The Map and Export workspaces before they are built. They say what they will
// hold and draw nothing: a made-up graph would be invented data (rule 3).
import type { View } from "./store";

const TEXT: Record<Exclude<View, "review">, { title: string; body: string }> = {
  map: {
    title: "Map",
    body:
      "The map will draw this run as a graph: each screen the agent visited, and the moves " +
      "between them. It shows how the agent found its way through the app, and where it lost " +
      "track of where it was. It isn't built yet.",
  },
  export: {
    title: "Export",
    body:
      "Export will write the corrected steps as training data, stopping at each correction. " +
      "It isn't built yet.",
  },
};

export function Later({ view }: { view: Exclude<View, "review"> }) {
  const { title, body } = TEXT[view];
  return (
    <section className="later" aria-label={title}>
      <h2>{title}</h2>
      <p>{body}</p>
      <p className="muted">Press 1 to go back to Review.</p>
    </section>
  );
}
