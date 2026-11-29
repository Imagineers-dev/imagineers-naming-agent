// STEP 36: off-topic messages are answered fast, by the config, with no LLM call. This runs real
// agent turns (not just the check, like stay-on-topic.eval.ts), so it measures what the founder
// gets: the reply text, how long they wait, and whether Claude ran at all.
//   gate  exact_redirect  the reply is exactly the off_topic message in guardrail.yaml
//   gate  no_llm_call     every model run in the turn was the fixed-reply model (lib/guardrails/
//                         fixed-reply-model.ts), read from eve's model.started events
//   gate  under_1s        send to reply in under 1 s (the Jev check is about 250 ms of it)
//   score ms              the wait, so runs can be compared
// It uses the 10 golden off-topic cases only: whether the check catches a message is
// stay-on-topic's job (its miss rate); this eval is about what happens once it has.
// Run on demand: npm run eval:fast-redirect
// Evals lesson: a guardrail has a cost too. Measure the wait and the spend, not only the label.
import { defineEval } from "eve/evals";
import { loadYaml } from "eve/evals/loaders";
import { satisfies } from "eve/evals/expect";
import { evalsPath } from "./lib/paths.js";
import { guardrail } from "#lib/guardrails/registry.js";
import { FIXED_REPLY_EVENT_ID } from "#lib/guardrails/fixed-reply-model.js";

type Case = { name: string; message: string };
const doc = await loadYaml(evalsPath("data/stay-on-topic.yaml"));
const cases = doc.off_topic as Case[];

// The redirect text, from the same config the agent runs.
const redirect = guardrail("stay-on-topic").answers.off_topic?.message?.trim() ?? "";
const normalise = (s: string) => s.replace(/\s+/g, " ").trim();
const LIMIT_MS = 1_000;

export default cases.map((c) =>
  defineEval({
    description: `fast-redirect/${c.name}`,
    tags: ["fast-redirect"],
    async test(t) {
      const started = Date.now();
      const turn = await t.send(c.message);
      const ms = Date.now() - started;
      t.succeeded();

      const models = turn.events.flatMap((e) =>
        e.type === "model.started" ? [(e.data as { modelId: string }).modelId] : [],
      );
      t.log(JSON.stringify({ ms, models, reply: turn.reply }));

      t.check(turn.reply ?? "", satisfies((r: string) => normalise(r) === normalise(redirect), "reply is exactly the configured redirect"))
        .label("exact_redirect");
      t.check(models, satisfies((m: string[]) => m.length > 0 && m.every((id) => id === FIXED_REPLY_EVENT_ID), "no LLM ran, only the fixed-reply model"))
        .label("no_llm_call");
      t.check(ms, satisfies((v: number) => v < LIMIT_MS, `reply in under ${LIMIT_MS} ms`)).label("under_1s");
      t.score({ score: Math.max(0, 1 - ms / LIMIT_MS), metadata: { ms } }).label("ms");
    },
  }),
);
