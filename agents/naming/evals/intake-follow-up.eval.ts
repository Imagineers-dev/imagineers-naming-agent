// STEP 32: vague naming briefs get a specific follow-up question, never the off-topic redirect.
// This one runs real agent turns (the guardrail and the agent together), so it checks what the
// founder actually sees when stay-on-topic says "unclear" (pass with a hint) or "on_topic".
//   gate  not_redirected   the reply is not the off-topic message from the guardrail config
//   gate  asks_question    the reply contains a question
//   soft  no_names_yet     no names were suggested before the question was answered
// Run on demand: npm run eval:followup
// Evals lesson: test each outcome the founder can see, not just the classifier's label.
import { defineEval } from "eve/evals";
import { loadYaml } from "eve/evals/loaders";
import { satisfies } from "eve/evals/expect";
import { evalsPath } from "./lib/paths.js";
import { extractNames } from "./lib/names.js";
import { caseMeta, DATASETS, goldenItemId, INTAKE_EXPECTED } from "./lib/case-meta.js";
import { liveIntakeCases } from "./lib/live-datasets.js";
import { guardrail } from "#lib/guardrails/registry.js";

type Case = { name: string; message: string; version?: string; itemId?: string };
const doc = await loadYaml(evalsPath("data/vague-briefs.yaml"));
const cases: Case[] = [...(doc.cases as Case[]), ...(await liveIntakeCases())];

// The redirect text, from the same config the agent runs.
const redirect = guardrail("stay-on-topic").answers.off_topic?.message?.trim() ?? "";
const normalise = (s: string) => s.replace(/\s+/g, " ").trim();

export default cases.map((c) =>
  defineEval({
    description: `intake-follow-up/${c.name}`,
    tags: ["intake-follow-up"],
    metadata: caseMeta({
      name: c.name,
      input: c.message,
      expected: INTAKE_EXPECTED,
      source: c.itemId ? "langfuse" : "golden-yaml",
      dataset: DATASETS.intake,
      itemId: c.itemId ?? goldenItemId(DATASETS.intake, c.name),
      ...(c.version ? { datasetVersion: c.version } : {}),
    }),
    async test(t) {
      const turn = await t.send(c.message);
      t.succeeded();
      const reply = turn.reply ?? "";

      t.check(reply, satisfies((r: string) => normalise(r) !== normalise(redirect), "not the off-topic redirect")).label("not_redirected");
      t.check(reply, satisfies((r: string) => r.includes("?"), "asks a follow-up question")).label("asks_question");
      t.check(extractNames(reply), satisfies((n: string[]) => n.length === 0, "no names before the question is answered"))
        .label("no_names_yet")
        .soft();
    },
  }),
);
