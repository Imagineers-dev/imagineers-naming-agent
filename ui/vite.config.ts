// The test bench's dev server. It serves the page and forwards every /eve request to the
// naming agent you started with `npm run dev` in the repo root, so the browser only ever
// talks to this one origin (no CORS, no change to the agent's channel).
import { readFile } from "node:fs/promises";
import { defineConfig, type Plugin } from "vite";

// GET /bench/verdict?session=<id>: the latest guardrail verdict the agent logged for that
// session, read from the agent's local log. Read-only: the page never runs the check itself.
// The agent writes it relative to where eve dev started: the repo root (npm run dev) or its folder.
const verdictLogs = process.env.GUARDRAIL_LOG
  ? [process.env.GUARDRAIL_LOG]
  : ["../.eve/guardrails/verdicts.jsonl", "../agents/naming/.eve/guardrails/verdicts.jsonl"];
const verdicts = (): Plugin => ({
  name: "bench-verdicts",
  configureServer(server) {
    server.middlewares.use("/bench/verdict", async (req, res) => {
      const session = new URL(req.url ?? "", "http://x").searchParams.get("session");
      const lines = (await Promise.all(verdictLogs.map((f) => readFile(f, "utf8").catch(() => "")))).join("\n");
      const latest = lines.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l))
        .filter((v) => v.sessionId === session).at(-1) ?? null;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(latest));
    });
  },
});

const agentUrl = process.env.EVE_URL ?? "http://127.0.0.1:2000";

// Pointed at the deployed agent (EVE_URL=https://...), the proxy signs each request with your
// Vercel OIDC token from ../.env.local (refresh it with `vercel env pull .env.local` in the repo
// root), which the agent's vercelOidc() auth accepts. The token never reaches the browser.
const oidcToken = async (): Promise<string | undefined> => {
  if (!agentUrl.startsWith("https://")) return undefined;
  const env = await readFile("../.env.local", "utf8").catch(() => "");
  return env.match(/^VERCEL_OIDC_TOKEN="?([^"\n]+)"?/m)?.[1];
};
const token = await oidcToken();
const authHeaders: Record<string, string> = token
  ? { authorization: `Bearer ${token}`, "x-vercel-trusted-oidc-idp-token": token }
  : {};

// The page calls /eve/naming/v1/... (the workspace route). The deployed app serves that path as is;
// `eve dev --agent naming` serves the agent at /eve/v1/..., so locally the proxy drops "/naming".
const local = !agentUrl.startsWith("https://");

export default defineConfig({
  plugins: [verdicts()],
  server: {
    proxy: {
      "/eve": {
        target: agentUrl,
        changeOrigin: true,
        headers: authHeaders,
        ...(local ? { rewrite: (path: string) => path.replace(/^\/eve\/naming\//, "/eve/") } : {}),
      },
    },
    // The page reuses the evals' name parser, which lives in the agent's evals.
    fs: { allow: [".", "../agents/naming/evals/lib"] },
  },
});
