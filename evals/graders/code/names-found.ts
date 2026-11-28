// STEP 4: code grader `names_found` (a GATE). If we can't even find names in the answer,
// nothing else is meaningful, so the eval fails outright.
// Convention: a code grader is named after its check; the file is kebab-case, the score
// name is snake_case (names-found.ts → names_found).
import type { EveEvalContext } from "eve/evals";
import { satisfies } from "eve/evals/expect";

export function namesFound(t: EveEvalContext, names: string[]) {
  t.check(names, satisfies<string[]>((n) => n.length > 0, "found names in the answer")).label("names_found");
}
