# Naming agent test bench (ui/)

An Effect UI page for trying briefs on the naming agent while the evals are built.
Type an idea, optionally pick a domain mode, press **Find names** (or Cmd/Ctrl+Enter), and the
names come back as cards. The raw reply and the exact message sent sit in the "For evals" drawer.
Plain CSS, light and dark modes, no UI framework beyond Effect UI.

## Run it locally

Two terminals:

```bash
# 1. the agent, from the repo root (serves http://127.0.0.1:2000)
npm run dev
```

```bash
# 2. the page, from ui/ (first time: npm install)
cd ui && npm run dev
```

Open http://localhost:5173.

## How it connects

The browser only talks to Vite. Vite forwards every `/eve/...` request to the agent
(`EVE_URL`, default `http://127.0.0.1:2000`), and the agent's `localDev()` auth lets
same-machine callers in. The page uses eve's own client (`eve/client`) to start a fresh
session with one message, the same thing an eval's `t.send(brief)` does, and shows the
names that `evals/lib/names.ts` pulls out of the reply.

## Rules

- `agent/` and `evals/` never import from `ui/`. The page may read from them.
- `ui/` is in `.vercelignore`, so `eve deploy` ships the agent exactly as before.
- Effect UI is a public preview from pkg.pr.new, pinned to commit `4ac356c`. To move to a newer
  snapshot, change that SHA in `package.json` for both `@effect/ui` and `@effect/ui-kit`.

## Against the deployed agent

```bash
cd ui && EVE_URL=https://naming-agent-eve.vercel.app npm run dev
```

Vite signs each forwarded request with your Vercel OIDC token from the repo's `.env.local`
(refresh it with `vercel env pull .env.local` when it expires). The "For evals" drawer reads
verdicts from your local log, so against the deployed agent it shows none; they're in the Vercel
logs instead.
