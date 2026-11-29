// STEP 22: eval cases from Langfuse datasets you label by hand. Helper, not an eval.
// In Langfuse, open a trace (or its "stay-on-topic" observation), "Add to dataset", and set the
// expected output:
//   stay-on-topic-live  <- stay-on-topic observations; expected output: on_topic or off_topic
//   core-live           <- agent traces;              expected output: a note on good names
// Only items with an expected output count: an unlabelled trace is not a test case. Items the
// seed script mirrored from the golden YAML are skipped here (the YAML is their source of truth).
// No Langfuse keys -> no live cases, and the evals run on the YAML golden set alone.
// Each run reads the dataset as of one moment (its version, an ISO timestamp) and records it on
// every case. Pin it with STAY_ON_TOPIC_LIVE_VERSION / CORE_LIVE_VERSION to rerun on the same data.
// Evals lesson: seeds teach the eval what you imagined; labelled traces teach it what users do.
import { DATASETS } from "./case-meta.js";

type Item = { id: string; input: unknown; expectedOutput?: unknown; metadata?: any; status?: string };

const runStartedAt = new Date().toISOString();

async function items(dataset: string, pinEnv: string): Promise<{ items: Item[]; version: string }> {
  const version = process.env[pinEnv] ?? runStartedAt;
  if (!process.env.LANGFUSE_PUBLIC_KEY || !process.env.LANGFUSE_SECRET_KEY) return { items: [], version };
  try {
    const { LangfuseClient } = await import("@langfuse/client");
    const ds = await new LangfuseClient().dataset.get(dataset, { version });
    const live = (ds.items as Item[]).filter((i) => i.status !== "ARCHIVED" && i.metadata?.source !== "golden-yaml");
    console.info(`[live-datasets] ${dataset}: ${live.length} labelled items as of ${version}`);
    return { items: live, version };
  } catch (error) {
    console.warn(`[live-datasets] couldn't read ${dataset} (run npm run seed:datasets once to create it): ${String(error).slice(0, 200)}`);
    return { items: [], version };
  }
}

// The text a person sent, whatever shape the trace stored it in (a string, { message }, a chat array).
export function textOf(input: unknown): string {
  if (typeof input === "string") {
    try { const parsed = JSON.parse(input); if (typeof parsed === "object" && parsed) return textOf(parsed); } catch {}
    return input;
  }
  if (Array.isArray(input)) return textOf([...input].reverse().find((m: any) => m?.role === "user") ?? input[input.length - 1]);
  if (input && typeof input === "object") {
    const o = input as Record<string, unknown>;
    for (const k of ["message", "brief", "text", "content", "input"]) if (k in o) return textOf(o[k]);
  }
  return "";
}

export interface LiveCase { name: string; message: string; expected: unknown; dataset: string; version: string; itemId: string }

const labelled = async (dataset: string, pinEnv: string): Promise<LiveCase[]> => {
  const { items: data, version } = await items(dataset, pinEnv);
  return data.flatMap((i) => {
    const message = textOf(i.input).trim();
    if (!message || i.expectedOutput == null || i.expectedOutput === "") return [];
    return [{ name: `live ${i.metadata?.name ?? i.id.slice(0, 8)}`, message, expected: i.expectedOutput, dataset, version, itemId: i.id }];
  });
};

// A topic label is on_topic or off_topic: as a string, or { topic } / { answer }.
const topicOf = (expected: unknown): string | undefined => {
  const e = typeof expected === "string" ? (() => { try { return JSON.parse(expected); } catch { return expected; } })() : expected;
  const v = typeof e === "string" ? e : (e as any)?.topic ?? (e as any)?.answer;
  return v === "on_topic" || v === "off_topic" ? v : undefined;
};

export async function liveTopicCases(): Promise<{ offTopic: LiveCase[]; onTopic: LiveCase[] }> {
  const all = await labelled(DATASETS.topic, "STAY_ON_TOPIC_LIVE_VERSION");
  for (const c of all.filter((c) => !topicOf(c.expected))) {
    console.warn(`[live-datasets] ${DATASETS.topic}: skipped "${c.message.slice(0, 60)}": set its expected output to on_topic or off_topic`);
  }
  return {
    offTopic: all.filter((c) => topicOf(c.expected) === "off_topic"),
    onTopic: all.filter((c) => topicOf(c.expected) === "on_topic"),
  };
}

export async function liveCoreCases(): Promise<LiveCase[]> {
  return labelled(DATASETS.core, "CORE_LIVE_VERSION");
}

export async function liveIntakeCases(): Promise<LiveCase[]> {
  return labelled(DATASETS.intake, "INTAKE_FOLLOW_UP_LIVE_VERSION");
}
