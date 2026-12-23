import { defineConfig } from "@playwright/test";

// The end-to-end tests run the page the way Hugo does: built, served by
// `replay open` on 127.0.0.1. They use Edge, which Windows already has, so no
// browser download is needed. The index lives in data/e2e, apart from yours,
// and holds the sample and the 12-step run.
const PORT = 8766;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: { baseURL: `http://127.0.0.1:${PORT}`, channel: "msedge", viewport: { width: 1440, height: 900 } },
  webServer: {
    command:
      `npm run build && cd ../backend && ` +
      `uv run replay --index ../data/e2e/index.sqlite open --no-serve ../samples/bare_run && ` +
      `uv run replay --index ../data/e2e/index.sqlite open --no-browser --port ${PORT} ../samples/sample_run`,
    url: `http://127.0.0.1:${PORT}/api/runs`,
    timeout: 180_000,
    reuseExistingServer: false,
  },
});
