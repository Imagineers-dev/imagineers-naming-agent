// STEP 3: the core eval. One file fans out over the dataset: one eval per brief
// (ids core/0000, core/0001, ...). Run just this set with:  npx eve eval core
import { defineEval } from "eve/evals";
import { loadYaml } from "eve/evals/loaders";
import { satisfies } from "eve/evals/expect";
import { extractNames, ONE_WORD } from "./lib/names.js";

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

      // STEP 4: gate. If we can't even find names, nothing else is meaningful.
      t.check(names, satisfies<string[]>((n) => n.length > 0, "found names in the answer")).label("names_found");

      // STEP 5: code grader (same rule as Promptfoo's one_word). Kept SOFT so it's a score
      // to compare across versions, not a build-breaker. `eve eval --strict` makes it fail.
      t.check(names, satisfies<string[]>((n) => n.every((x) => ONE_WORD.test(x)), "every name is one word"))
        .label("one_word")
        .soft();

      // STEP 6: LLM judge (same rubric as Promptfoo's flows_as_one_word).
      // Judge scores are soft by default; atLeast sets the pass bar.
      t.judge(
        "Look only at the product names the answer proposes (ignore explanations). " +
          "True only if every name reads as one coined word that flows, like Snapchat or Netflix. " +
          "False if any name is two words joined together, like SnapLedger or LensLedger, " +
          "or contains a space or hyphen.",
        { on: reply },
      )
        .label("flows_as_one_word")
        .atLeast(0.5);
    },
  }),
);
