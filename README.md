# naming-agent-eve

This is an [eve](https://eve.dev) agent bootstrapped with [`eve init`](https://eve.dev/docs/reference/cli#eve-init).

## Getting started

First, run the development server:

```bash
eve dev
```

The development TUI opens an interactive session where you can send messages to your agent.

Start by editing `agent/instructions.md` to define the agent's identity, purpose, tone, and response guidelines. Configure its model and runtime behavior in `agent/agent.ts`.

Add capabilities under `agent/`, including tools, connections, channels, skills, subagents, and schedules. eve reloads your changes as you work.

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

## Stay on topic (input guardrail)

Before the agent names anything, a decision model checks that the message is a naming request
(`agent/instructions/stay-on-topic.ts`). Off topic and more than 90% sure: a one-line redirect.
Unclear, unsure, timed out or failed: one follow-up question. On topic: names as usual.

Add to `.env` (keys are never logged):

| Variable | What it does |
| --- | --- |
| `JEV_API_KEY` | TypeSafe Jev key (default provider). `TYPESAFE_AI_API_KEY` also works. |
| `OPENAI_API_KEY` | OpenAI key, for the Decisions API. |
| `STAY_ON_TOPIC_PROVIDER` | `jev` (default) or `openai`. |
| `STAY_ON_TOPIC_SHADOW` | `1` = log verdicts only, never change the reply. |

Without a key for the chosen provider the guardrail is off and the agent behaves as before.
Every verdict goes to the console and to `.eve/stay-on-topic/verdicts.jsonl`.

Eval it (no agent turns, the check only):

```bash
npm run eval:topic          # Jev
npm run eval:topic:openai   # OpenAI, same set
```

## Eval data: golden seeds in git, the rest in Langfuse

Add to `.env`: `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL`
(for example `https://cloud.langfuse.com`). Without them, nothing is traced or reported.

- Agent traces and stay-on-topic verdicts go to Langfuse over OpenTelemetry (`agent/instrumentation/`).
- `evals/data/*.yaml` hold small, fixed golden sets that work offline.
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
