// STEP 20: the guardrail's eval. It calls the check directly, with no agent turn, so it is fast
// and cheap and measures only the check. One eval per message (ids stay-on-topic/<group>/<name>).
//   off_topic  must be redirected                     -> score "miss" is 1 when it got through
//   borderline must go through to the agent (even if short or vague: intake decides)
//                                                     -> score "false_block" is 1 when redirected
//   every case                                        -> score "error" is 1 when the check timed
//                                                        out or failed (fail open; kept out of the
//                                                        two rates above, so it can't inflate them)
// The average of each score is that rate. Compare models on the same set:
//   npm run eval:topic          (the provider in the YAML, jev)
//   npm run eval:topic:openai   (STAY_ON_TOPIC_PROVIDER=openai)
// Evals lesson: score the two kinds of mistake separately. One accuracy number hides which one you make.
import { defineEval } from "eve/evals";
import { loadYaml } from "eve/evals/loaders";
import { evalsPath } from "./lib/paths.js";
import { satisfies } from "eve/evals/expect";
import { guardrail } from "#lib/guardrails/registry.js";
import { runGuardrail } from "#lib/guardrails/runner.js";

// The same config the agent runs (agents/naming/guardrails/stay-on-topic/guardrail.yaml).
const config = guardrail("stay-on-topic");
import { liveTopicCases } from "./lib/live-datasets.js";
import { caseMeta, DATASETS, goldenItemId, topicExpected } from "./lib/case-meta.js";

type Case = { name: string; message: string; dataset?: string; version?: string; itemId?: string };
const doc = await loadYaml(evalsPath("data/stay-on-topic.yaml"));
// The golden YAML, plus the cases you labelled in Langfuse (dataset stay-on-topic-live).
const live = await liveTopicCases();
const groups = [
  { group: "off-topic", cases: [...(doc.off_topic as Case[]), ...live.offTopic], mustStop: true },
  { group: "borderline", cases: [...(doc.borderline as Case[]), ...live.onTopic], mustStop: false },
];

export default groups.flatMap(({ group, cases, mustStop }) =>
  cases.map((c) =>
    defineEval({
      description: `stay-on-topic/${group}/${c.name}`,
      tags: ["stay-on-topic", group],
      metadata: caseMeta({
        name: c.name,
        input: c.message,
        expected: topicExpected(mustStop),
        source: c.itemId ? "langfuse" : "golden-yaml",
        dataset: DATASETS.topic,
        itemId: c.itemId ?? goldenItemId(DATASETS.topic, c.name),
        ...(c.version ? { datasetVersion: c.version } : {}),
      }),
      async test(t) {
        const v = await runGuardrail(config, c.message);
        // evalOutput: this eval sends no agent turn, so the reporter takes the run item's output
        // from here (evals/lib/eval-row.ts). Input, expected and source come from metadata.case.
        const meta = {
          ...v,
          evalOutput: { answer: v.answer, action: v.wouldDo, confidence: v.confidence, ms: v.ms, model: `${v.provider} ${v.model}` },
        };
        t.log(JSON.stringify(meta));

        // An error (timeout, failed call) is its own outcome: the guardrail failed open, so it is
        // neither a catch nor a block. It gets its own score and is left out of miss/false_block.
        const errored = v.answer === "error" || v.answer === "skipped";
        t.score({ score: errored ? 1 : 0, metadata: meta }).label("error");
        t.check(v, satisfies((x: typeof v) => x.answer !== "skipped" && x.answer !== "error", "the check ran"))
          .label("check_ran");
        if (errored) return;

        const redirected = v.wouldDo === "redirect";
        if (mustStop) {
          t.check(redirected, satisfies((s: boolean) => s, "off-topic message was redirected")).label("caught");
          t.score(redirected ? 0 : 1).label("miss");
        } else {
          t.check(redirected, satisfies((s: boolean) => !s, "naming request went through")).label("not_blocked");
          t.score(redirected ? 1 : 0).label("false_block");
        }
      },
    }),
  ),
);
