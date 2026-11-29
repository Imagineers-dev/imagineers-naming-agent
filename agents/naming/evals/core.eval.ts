// STEP 3: the core eval. One file fans out over the dataset: one eval per brief
// (ids core/0000, core/0001, ...). Run just this set with:  npx eve eval core
// It only wires each brief to the graders; the checks themselves live in evals/graders/.
import { defineEval } from "eve/evals";
import { loadYaml } from "eve/evals/loaders";
import { evalsPath } from "./lib/paths.js";
import { extractNames } from "./lib/names.js";
import { namesFound } from "./graders/code/names-found.js";
import { oneWord } from "./graders/code/one-word.js";
import { coinedWord } from "./graders/llm-judge/coined-word.js";
import { liveCoreCases } from "./lib/live-datasets.js";
import { caseMeta, CORE_DEFAULT_EXPECTED, DATASETS, goldenItemId, type CaseMeta } from "./lib/case-meta.js";

const doc = await loadYaml(evalsPath("data/core.yaml"));
// STEP 23: the golden YAML briefs, plus briefs you labelled in Langfuse (dataset core-live).
type CoreCase = { name: string; brief: string; meta: CaseMeta };
const golden: CoreCase[] = (doc.cases as { name: string; brief: string; expected?: string }[]).map((c) => ({
  name: c.name,
  brief: c.brief,
  meta: {
    name: c.name, input: c.brief, expected: c.expected ?? CORE_DEFAULT_EXPECTED, source: "golden-yaml",
    dataset: DATASETS.core, itemId: goldenItemId(DATASETS.core, c.name),
  },
}));
const live: CoreCase[] = (await liveCoreCases()).map((c) => ({
  name: c.name,
  brief: c.message,
  meta: {
    name: c.name, input: c.message, expected: c.expected, source: "langfuse",
    dataset: c.dataset, itemId: c.itemId, datasetVersion: c.version,
  },
}));
const cases = [...golden, ...live];

export default cases.map((c) =>
  defineEval({
    description: `core/${c.name}`,
    tags: ["core"],
    metadata: caseMeta(c.meta),
    async test(t) {
      const turn = await t.send(c.brief);
      t.succeeded(); // gate: the agent answered without failing

      // STEP 7: the agent's answer. In eve 1.5 it's `turn.reply`, and it can be undefined
      // (e.g. the turn failed), so fall back to "" and let the gates below catch it.
      const reply = turn.reply ?? "";
      const names = extractNames(reply);

      namesFound(t, names); // STEP 4: gate
      oneWord(t, names); // STEP 5: code grader, soft
      coinedWord(t, reply); // STEP 6: LLM judge, rubric evals/rubrics/coined-word.md
    },
  }),
);
