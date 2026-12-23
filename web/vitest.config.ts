import { defineConfig } from "vitest/config";

// Unit tests cover the rules in plain TypeScript (layout, keys, the player), so
// they need neither React nor a browser. Playwright covers the page itself.
export default defineConfig({ test: { include: ["src/**/*.test.ts"] } });
