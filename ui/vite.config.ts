// The test bench's dev server. It serves the page and forwards every /eve request to the
// naming agent you started with `npm run dev` in the repo root, so the browser only ever
// talks to this one origin (no CORS, no change to the agent's channel).
import { defineConfig } from "vite";

const agentUrl = process.env.EVE_URL ?? "http://127.0.0.1:2000";

export default defineConfig({
  server: {
    proxy: { "/eve": { target: agentUrl, changeOrigin: true } },
    // The page reuses the evals' name parser, which lives outside ui/.
    fs: { allow: [".", "../evals/lib"] },
  },
});
