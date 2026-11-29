// STEP 30: the decision table, generic and pure (tested offline in evals/lib/eval-row.test.mts).
// The config says what each answer does. A `reply` answer only replies above its min_confidence;
// below it, the message passes, with the answer's hint if it has one (the check leaned that way
// but wasn't sure, so the agent gets told to stay short). "error" (timeout or failed call) and "skipped" (no key) pass.
import type { Outcome } from "./load.js";

export type Action = "allow" | "redirect";

export interface Decided {
  readonly action: Action;
  readonly message?: string; // for redirect: what the founder sees
  readonly hint?: string; // for allow: extra guidance for the agent
}

export function decideOutcome(answers: Readonly<Record<string, Outcome>>, answer: string, confidence: number): Decided {
  const o = answers[answer];
  if (!o) return { action: "allow" }; // error, skipped, or an answer the config doesn't know
  if (o.then === "reply") {
    if (confidence > (o.min_confidence ?? 0)) return { action: "redirect", message: o.message! };
    return o.hint ? { action: "allow", hint: o.hint } : { action: "allow" };
  }
  return o.hint ? { action: "allow", hint: o.hint } : { action: "allow" };
}
