// STEP 3: the core eval. One file fans out over the dataset: one eval per brief
// (ids core/0000, core/0001, ...). Run just this set with:  npx eve eval core
// It only wires each brief to the graders; the checks themselves live in evals/graders/.
import { defineEval } from "eve/evals";
import { loadYaml } from "eve/evals/loaders";
import { extractNames } from "./lib/names.js";
import { namesFound } from "./graders/code/names-found.js";
import { oneWord } from "./graders/code/one-word.js";
import { coinedWord } from "./graders/llm-judge/coined-word.js";

const doc = await loadYaml("evals/data/core.yaml");
const cases = doc.cases as readonly { name: string; brief: string }[];

export default cases.map((c) =>
  defineEval({
    description: `core/${c.name}`,
    tags: ["core"],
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
