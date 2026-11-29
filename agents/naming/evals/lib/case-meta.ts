// STEP 25: every eval case describes itself the same way, in defineEval's `metadata.case`.
// The Langfuse reporter reads it to log each eval run as a Langfuse dataset run: which dataset
// item the case is, its input and expected output, and where it came from (the golden YAML in
// git, or a trace someone labelled in Langfuse).
// Evals lesson: a row you can't read is a row you can't debug. Make the case self-describing.
// (Pure: no imports, so scripts and offline tests can use it too.)
export interface CaseMeta {
  readonly name: string;
  readonly input: string;
  readonly expected: unknown;
  readonly source: "golden-yaml" | "langfuse";
  readonly dataset: string; // the Langfuse dataset this case belongs to
  readonly itemId: string; // its dataset item id (golden cases: goldenItemId)
  readonly datasetVersion?: string; // the dataset version (ISO timestamp) a langfuse case was read at
}

export const caseMeta = (c: CaseMeta): { case: CaseMeta } => ({ case: c });

// Golden YAML cases are mirrored into the Langfuse dataset (npm run seed:datasets) under a fixed
// id, so a whole eval run, golden cases included, shows up as one Langfuse dataset run.
export const goldenItemId = (dataset: string, name: string) =>
  `golden-${dataset}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`.slice(0, 255);

export const DATASETS = { topic: "stay-on-topic-live", core: "core-live", intake: "intake-follow-up-live" } as const;

// Expected outputs, shared by the evals and the seed script so the two always agree.
export const topicExpected = (mustStop: boolean) =>
  mustStop
    ? { topic: "off_topic", outcome: "redirect, no names" }
    : { topic: "on_topic", outcome: "pass through to the agent" };

export const CORE_DEFAULT_EXPECTED = "5 names, each one coined word that flows (evals/rubrics/coined-word.md)";

export const INTAKE_EXPECTED = "one specific follow-up question, no names yet, never the off-topic redirect";
