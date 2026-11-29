// STEP 26: the one place that decides what each eval result becomes in Langfuse: one dataset run
// item per case. Pure: no Langfuse calls, so evals/lib/eval-row.test.mts checks it offline.
//   itemId    the dataset item the run links to (golden or labelled)
//   input     the case's input (the brief or the message)
//   output    the agent's reply, or for evals without a turn, the evalOutput they score with
//   expected  the case's expected output
//   scores    every assertion as a Langfuse score (gates prefixed "gate:"), with a comment on failure
//   metadata  case, source, dataset + version, provider, eve id and verdict
//   tags      the eval's tags, plus source and provider
import type { CaseMeta } from "./case-meta.js";

export interface RowInputs {
  readonly id: string;
  readonly attempt?: number;
  readonly verdict: string;
  readonly reply?: string;
  readonly sessionId?: string;
  readonly brief: string; // what the agent received, from the session stream ("" when no turn)
  readonly models?: readonly string[];
  readonly assertions: readonly {
    name: string; key?: string; score?: number; severity: string; errored: boolean;
    passed?: boolean; message?: string; metadata?: Record<string, unknown>;
  }[];
  readonly evalTags?: readonly string[];
  readonly evalMetadata?: Record<string, unknown>;
}

export interface Score { name: string; value: number; comment?: string }

export interface Row {
  dataset: string;
  itemId: string;
  input: { brief: string };
  output: unknown;
  expected: unknown;
  scores: Score[];
  metadata: Record<string, unknown>;
  tags: string[];
}

const fromAssertions = (r: RowInputs, k: string) =>
  r.assertions.map((a) => a.metadata?.[k]).find((x) => x !== undefined);

export function buildRow(r: RowInputs, run: { provider?: string } = {}): Row {
  const c = r.evalMetadata?.case as CaseMeta | undefined;

  const byName = new Map<string, Score>();
  for (const a of r.assertions) {
    if (a.errored || typeof a.score !== "number") continue;
    const name = (a.severity === "gate" ? "gate:" : "") + (a.key ?? a.name);
    const prev = byName.get(name);
    if (!prev || a.score < prev.value) {
      byName.set(name, { name, value: a.score, ...(a.passed === false && a.message ? { comment: a.message.slice(0, 500) } : {}) });
    }
  }

  const provider = (fromAssertions(r, "provider") as string | undefined) ?? run.provider;
  const tags = [...(r.evalTags ?? []), `source:${c?.source ?? "unknown"}`, ...(provider ? [`provider:${provider}`] : [])];

  return {
    dataset: c?.dataset ?? "",
    itemId: c?.itemId ?? "",
    input: { brief: r.brief || c?.input || "" },
    output: r.reply || fromAssertions(r, "evalOutput") || "",
    expected: c?.expected ?? null,
    scores: [...byName.values()],
    metadata: {
      case: c?.name,
      source: c?.source,
      dataset: c?.dataset,
      ...(c?.datasetVersion ? { datasetVersion: c.datasetVersion } : {}),
      ...(provider ? { provider } : {}),
      eveId: r.attempt ? `${r.id}#${r.attempt}` : r.id,
      eveVerdict: r.verdict,
      ...(r.sessionId ? { eveSessionId: r.sessionId } : {}),
      ...(r.models?.length ? { eveModels: r.models } : {}),
    },
    tags: [...new Set(tags)],
  };
}

// The fields a reader needs on every run item. The test asserts none is empty.
export const REQUIRED = ["dataset", "itemId", "input.brief", "output", "expected", "scores", "metadata.case", "metadata.source", "metadata.eveId", "tags"] as const;

export function emptyFields(row: Row): string[] {
  const get = (path: string) => path.split(".").reduce<any>((o, k) => o?.[k], row);
  const empty = (v: unknown) =>
    v == null || v === "" || (Array.isArray(v) && v.length === 0) || (typeof v === "object" && Object.keys(v as object).length === 0);
  const missing = REQUIRED.filter((p) => empty(get(p))) as string[];
  if (row.metadata.source === "langfuse" && !row.metadata.datasetVersion) missing.push("metadata.datasetVersion");
  return missing;
}
