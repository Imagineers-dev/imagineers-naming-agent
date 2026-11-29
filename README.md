# naming-agent-eve

This is an [eve](https://eve.dev) agent bootstrapped with [`eve init`](https://eve.dev/docs/reference/cli#eve-init).

## Getting started

First, run the development server:

```bash
eve dev
```

The development TUI opens an interactive session where you can send messages to your agent.

Start by editing `agents/naming/agent/instructions.md` to define the agent's identity, purpose, tone, and response guidelines. Configure its model and runtime behavior in `agents/naming/agent/agent.ts`.

Add capabilities under `agents/naming/agent/`, including tools, connections, channels, skills, subagents, and schedules. eve reloads your changes as you work.

## Learn more

To learn more about eve, explore these resources:

- [eve documentation](https://eve.dev/docs) — learn about eve's features and authoring APIs.
- [eve on GitHub](https://github.com/vercel/eve) — view the source and contribute.

## Deploy on Vercel

Deploy your agent to [Vercel](https://vercel.com) from the project root:

```bash
eve deploy
```

`eve deploy` links a Vercel project if needed and deploys the agent to production. See the [eve deployment documentation](https://eve.dev/docs/guides/deployment/vercel) for authentication, environment variables, and deployment options.

## Layout

The repo is an eve agent workspace with one agent, `naming`, which owns everything about itself:

```
agents/naming/
├── agent/        eve's slots: agent.ts, instructions.md (config), thin hook-in files,
│                 and lib/ (all agent code)
├── guardrails/   config: one folder per guardrail, guardrail.yaml
└── evals/        evals.config.ts, data/ and rubrics/ (config), *.eval.ts, lib/ and graders/ (code)
ui/               the test bench page (separate app)
scripts/          generators and one-off scripts
```

The npm scripts pass `--agent naming`, so `npm run dev`, `npm run eval:core` and the rest work from
the repo root. The deployed agent's routes are under `/eve/naming/v1/`.

## Guardrails (stay on topic)

Each guardrail is a folder, `agents/naming/guardrails/<name>/guardrail.yaml` (question, answers,
which answers block and above what confidence, the reply, the timeout, the default model). A new
guardrail is just a new folder: `scripts/gen-guardrails.mjs` writes the list before dev, build,
deploy and evals. The engine lives in `agents/naming/agent/lib/guardrails/`. The agent and the eval
read the same file.

`stay-on-topic` redirects only a clearly off-topic message (`off_topic` above 0.9). Everything else,
including unclear or short briefs and timeouts, goes to the agent, whose intake decides on a
follow-up.

| Variable | What it does |
| --- | --- |
| `JEV_API_KEY` | TypeSafe Jev key. `TYPESAFE_AI_API_KEY` also works. |
| `OPENAI_API_KEY` | OpenAI key, for the Decisions API. |
| `STAY_ON_TOPIC_PROVIDER` | `jev` or `openai`, overriding the YAML for one run. |
| `STAY_ON_TOPIC_SHADOW` | `1` = log verdicts only, never change the reply. |

Without a key for the chosen provider, the guardrail is off. Every verdict goes to the console and
to `.eve/guardrails/verdicts.jsonl`. Eval it (no agent turns, the check only), on demand:

```bash
npm run eval:topic          # Jev
npm run eval:topic:openai   # OpenAI, same set
```

## Eval data: golden seeds in git, the rest in Langfuse

Add to `.env`: `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL`
(for example `https://cloud.langfuse.com`). Without them, nothing is traced or reported.

- Agent traces and stay-on-topic verdicts go to Langfuse over OpenTelemetry (`agents/naming/agent/instrumentation/`).
- `agents/naming/evals/data/*.yaml` hold small, fixed golden sets that work offline.
- Cases that grow from real use live in Langfuse datasets: `stay-on-topic-live` (expected output
  `on_topic` / `off_topic`) and `core-live` (expected output: a note). In Langfuse, open a trace or
  its `stay-on-topic` observation, "Add to dataset", and set the expected output.
- Every eval run is logged as a Langfuse dataset run, named `<branch> · <provider> · <time>`.
- Each run reads the datasets as of its start time; pin one with `STAY_ON_TOPIC_LIVE_VERSION` /
  `CORE_LIVE_VERSION` (an ISO timestamp).

```bash
npm run seed:datasets   # once: create the datasets, mirror the golden YAML, add the 20 moved cases
npm run test:rows       # offline check of what each run item will contain
```
