# Parked: persona and rules add-ons

These are the persona and rules files from the Promptfoo project. They are parked here
(outside `agent/`) because eve builds ONE agent from `agent/`, and an eve eval run tests
that one agent. There is no per-run switch like Promptfoo's provider config.

The eve way to compare variants is an **agent workspace**: one folder per variant under
`agents/` (for example `agents/v0/`, `agents/persona/`, `agents/rules/`, `agents/both/`),
each with its own `agent/instructions.md`, and `npx eve eval --agent <name>` per variant.
That's the next step, once the single v0 agent and its evals work.
