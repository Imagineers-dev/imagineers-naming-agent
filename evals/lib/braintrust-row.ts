// STEP 26: the one place that decides what a Braintrust experiment row contains. Pure: no
// Braintrust calls, so evals/lib/braintrust-row.test.mts checks it offline.
//   input     the case's input (the brief or the message)
//   output    the agent's reply, or for evals without a turn, the evalOutput they score with
//   expected  the case's expected outcome (YAML, or the dataset row's expected)
//   scores    every assertion, gates prefixed "gate:"
//   metadata  case name, source, dataset + version, eve id, verdict, provider, failures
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
  readonly traceIds?: readonly string[];
  readonly assertions: readonly {
    name: string; key?: string; score?: number; severity: string; errored: boolean;
    passed?: boolean; message?: string; metadata?: Record<string, unknown>;
  }[];
  readonly evalTags?: readonly string[];
  readonly evalMetadata?: Record<string, unknown>;
  readonly error?: unknown;
}

export interface Row {
  input: { brief: string };
  output: unknown;
  expected: unknown;
  scores: Record<string, number>;
  metadata: Record<string, unknown>;
  tags: string[];
}

const fromScores = (r: RowInputs, k: string) =>
  r.assertions.map((a) => a.metadata?.[k]).find((x) => x !== undefined);

export function buildRow(r: RowInputs, run: { provider?: string } = {}): Row {
  const c = r.evalMetadata?.case as CaseMeta | undefined;

  const scores: Record<string, number> = {};
  for (const a of r.assertions) {
    if (a.errored || typeof a.score !== "number") continue;
    const name = (a.severity === "gate" ? "gate:" : "") + (a.key ?? a.name);
    scores[name] = Math.min(scores[name] ?? 1, a.score);
  }

  const provider = (fromScores(r, "provider") as string | undefined) ?? run.provider;
  const tags = [
    ...(r.evalTags ?? []),
    `source:${c?.source ?? "unknown"}`,
    ...(provider ? [`provider:${provider}`] : []),
  ];

  return {
    input: { brief: r.brief || c?.input || "" },
    output: r.reply || fromScores(r, "evalOutput") || "",
    expected: c?.expected ?? null,
    scores,
    metadata: {
      case: c?.name,
      source: c?.source,
      ...(c?.dataset ? { dataset: c.dataset, datasetVersion: c.datasetVersion ?? "latest", datasetRowId: c.datasetRowId } : {}),
      ...(provider ? { provider } : {}),
      eveId: r.attempt ? `${r.id}#${r.attempt}` : r.id,
      eveVerdict: r.verdict,
      ...(r.sessionId ? { eveSessionId: r.sessionId } : {}),
      ...(r.models?.length ? { eveModels: r.models } : {}),
      ...(r.traceIds?.length ? { eveTraceIds: r.traceIds } : {}),
      eveFailedAssertions: r.assertions.filter((a) => a.passed === false).map((a) => ({ name: a.key ?? a.name, message: a.message })),
    },
    tags: [...new Set(tags)],
  };
}

// The fields a reader needs on every row. The test asserts none is empty.
export const REQUIRED = ["input.brief", "output", "expected", "scores", "metadata.case", "metadata.source", "metadata.eveId", "tags"] as const;

export function emptyFields(row: Row): string[] {
  const get = (path: string) => path.split(".").reduce<any>((o, k) => o?.[k], row);
  const empty = (v: unknown) =>
    v == null || v === "" || (Array.isArray(v) && v.length === 0) || (typeof v === "object" && Object.keys(v as object).length === 0);
  const missing = REQUIRED.filter((p) => empty(get(p))) as string[];
  if (row.metadata.source === "braintrust" && !row.metadata.datasetVersion) missing.push("metadata.datasetVersion");
  return missing;
}
