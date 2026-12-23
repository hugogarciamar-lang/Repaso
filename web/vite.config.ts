import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The page talks only to the local Python server (rule 6). During development
// Vite serves the page on 127.0.0.1:5173 and passes /api through to it.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:8765" },
  },
});
