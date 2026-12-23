// Two pages, chosen by the address: /runs/<id> is the replay page, anything else
// lists the runs. That's too little to need a router library.
import { ReplayPage } from "./ReplayPage";
import { RunsPage } from "./runs/RunsPage";

export function App() {
  const match = /^\/runs\/([^/]+)\/?$/.exec(window.location.pathname);
  if (match?.[1]) return <ReplayPage runId={decodeURIComponent(match[1])} />;
  return <RunsPage />;
}
