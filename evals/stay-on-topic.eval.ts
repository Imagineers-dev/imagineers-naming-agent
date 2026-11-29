// STEP 20: the guardrail's eval. It calls the check directly, with no agent turn, so it is fast
// and cheap and measures only the check. One eval per message (ids stay-on-topic/<group>/<name>).
//   off_topic  must be stopped (redirect or ask)   -> score "miss" is 1 when it got through
//   borderline must be allowed through to the agent -> score "false_block" is 1 when it was stopped
// The average of each score is that rate. Compare models on the same set:
//   STAY_ON_TOPIC_PROVIDER=jev    npx eve eval stay-on-topic
//   STAY_ON_TOPIC_PROVIDER=openai npx eve eval stay-on-topic
// Evals lesson: score the two kinds of mistake separately. One accuracy number hides which one you make.
import { defineEval } from "eve/evals";
import { loadYaml } from "eve/evals/loaders";
import { satisfies } from "eve/evals/expect";
import { checkTopic } from "#lib/stay-on-topic/check.js";
import { liveTopicCases } from "./lib/live-datasets.js";
import { caseMeta } from "./lib/case-meta.js";

type Case = { name: string; message: string; dataset?: string; version?: string; rowId?: string };
const doc = await loadYaml("evals/data/stay-on-topic.yaml");
// Seeds from the YAML, plus the cases you labelled in Braintrust (dataset stay-on-topic-live).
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
        expected: mustStop
          ? { topic: "off_topic", outcome: "redirect or ask, no names" }
          : { topic: "on_topic", outcome: "allow through to the agent" },
        source: c.dataset ? "braintrust" : "golden-yaml",
        ...(c.dataset ? { dataset: c.dataset, datasetVersion: c.version ?? "latest", datasetRowId: c.rowId } : {}),
      }),
      async test(t) {
        const v = await checkTopic(c.message);
        // Where the case came from: the golden YAML, or a Braintrust dataset at a version.
        // evalOutput: this eval sends no agent turn, so the reporter takes the row's output from
        // here (evals/lib/braintrust-row.ts). Input, expected and source come from metadata.case.
        const meta = {
          ...v,
          evalOutput: { answer: v.answer, action: v.wouldDo, confidence: v.confidence, ms: v.ms, model: `${v.provider} ${v.model}` },
        };
        t.log(JSON.stringify(meta));

        // Gate: the check really ran (a missing key or a failed call isn't a verdict).
        t.check(v, satisfies((x: typeof v) => x.answer !== "skipped" && x.answer !== "error", "the check ran"))
          .label("check_ran");

        const stopped = v.wouldDo !== "allow";
        if (mustStop) {
          t.check(stopped, satisfies((s: boolean) => s, "off-topic message was stopped")).label("caught");
          t.score({ score: stopped ? 0 : 1, metadata: meta }).label("miss");
        } else {
          t.check(stopped, satisfies((s: boolean) => !s, "naming request went through")).label("not_blocked");
          t.score({ score: stopped ? 1 : 0, metadata: meta }).label("false_block");
        }
      },
    }),
  ),
);
