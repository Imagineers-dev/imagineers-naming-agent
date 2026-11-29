// STEP 25: every eval case describes itself the same way, in defineEval's `metadata.case`.
// The Braintrust reporter reads it, so each experiment row shows the input, the expected
// outcome, where the case came from (golden YAML or a Braintrust dataset at a version) and its
// name, even for evals that never start an agent turn.
// Evals lesson: a row you can't read is a row you can't debug. Make the case self-describing.
export interface CaseMeta {
  readonly name: string;
  readonly input: string;
  readonly expected: unknown;
  readonly source: "golden-yaml" | "braintrust";
  readonly dataset?: string;
  readonly datasetVersion?: string;
  readonly datasetRowId?: string;
}

export const caseMeta = (c: CaseMeta): { case: CaseMeta } => ({ case: c });
