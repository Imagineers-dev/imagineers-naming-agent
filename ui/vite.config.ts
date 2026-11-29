// The test bench's dev server. It serves the page and forwards every /eve request to the
// naming agent you started with `npm run dev` in the repo root, so the browser only ever
// talks to this one origin (no CORS, no change to the agent's channel).
import { readFile } from "node:fs/promises";
import { defineConfig, type Plugin } from "vite";

// GET /bench/verdict?session=<id>: the latest stay-on-topic verdict the agent logged for that
// session, read from the agent's local log. Read-only: the page never runs the check itself.
const verdictLog = process.env.STAY_ON_TOPIC_LOG ?? "../.eve/stay-on-topic/verdicts.jsonl";
const verdicts = (): Plugin => ({
  name: "bench-verdicts",
  configureServer(server) {
    server.middlewares.use("/bench/verdict", async (req, res) => {
      const session = new URL(req.url ?? "", "http://x").searchParams.get("session");
      const lines = await readFile(verdictLog, "utf8").catch(() => "");
      const latest = lines.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))
        .filter((v) => v.sessionId === session).at(-1) ?? null;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(latest));
    });
  },
});

const agentUrl = process.env.EVE_URL ?? "http://127.0.0.1:2000";

export default defineConfig({
  plugins: [verdicts()],
  server: {
    proxy: { "/eve": { target: agentUrl, changeOrigin: true } },
    // The page reuses the evals' name parser, which lives outside ui/.
    fs: { allow: [".", "../evals/lib"] },
  },
});
