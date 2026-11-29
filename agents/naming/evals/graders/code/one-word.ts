// STEP 5: code grader `one_word` (SOFT): every name is one word, no spaces, hyphens or symbols.
// Same rule as Promptfoo's one_word. Soft = a score to compare across versions, not a
// build-breaker; `eve eval --strict` turns soft misses into failures.
import type { EveEvalContext } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { ONE_WORD } from "../../lib/names.js";

export function oneWord(t: EveEvalContext, names: string[]) {
  t.check(names, satisfies<string[]>((n) => n.every((x) => ONE_WORD.test(x)), "every name is one word"))
    .label("one_word")
    .soft();
}
