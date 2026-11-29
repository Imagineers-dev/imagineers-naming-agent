// STEP 30: the decision table, generic and pure (tested offline in evals/lib/eval-row.test.mts).
// An answer blocks only if the config lists it under `block` and the confidence is strictly above
// its threshold. Everything else passes, including "error" (fail open) and "skipped" (no key).
export type Action = "allow" | "redirect";

export const actionFor = (block: Readonly<Record<string, number>>, answer: string, confidence: number): Action =>
  answer in block && confidence > block[answer]! ? "redirect" : "allow";
