// STEP 22: eval cases from Braintrust datasets you label by hand. Helper, not an eval.
// You review traces in Braintrust, set "expected", and "Add to dataset":
//   stay-on-topic-live  <- "stay-on-topic" spans; expected: on_topic or off_topic
//   core-live           <- whole agent traces;   expected: anything (a note on what good looks like)
// Only rows with an expected value count: an unlabelled trace is not a test case.
// No BRAINTRUST_API_KEY -> no live cases, and the evals run on the YAML seeds alone.
// Each run reads one dataset version and records it on every live case, so a score can be
// traced to the exact data. Pin one with STAY_ON_TOPIC_LIVE_VERSION / CORE_LIVE_VERSION.
// Evals lesson: seeds teach the eval what you imagined; labelled traces teach it what users do.

type Row = { id: string; input: unknown; expected?: unknown; metadata?: { name?: string } };

async function rows(dataset: string, pinEnv: string): Promise<{ rows: Row[]; version?: string }> {
  if (!process.env.BRAINTRUST_API_KEY) return { rows: [] };
  try {
    const { initDataset } = await import("braintrust");
    const pinned = process.env[pinEnv];
    const ds = initDataset({
      project: "naming-agent",
      dataset,
      apiKey: process.env.BRAINTRUST_API_KEY,
      ...(pinned ? { version: pinned } : {}),
    });
    const data = (await ds.fetchedData()) as Row[];
    const version = pinned ?? (await ds.version());
    console.info(`[live-datasets] ${dataset}: ${data.length} rows at version ${version ?? "none yet"}`);
    return { rows: data, ...(version ? { version } : {}) };
  } catch (error) {
    console.warn(`[live-datasets] couldn't read ${dataset}: ${String(error)}`);
    return { rows: [] };
  }
}

// The text a person sent, whatever shape the trace stored it in.
export function textOf(input: unknown): string {
  if (typeof input === "string") return input;
  if (Array.isArray(input)) return textOf([...input].reverse().find((m: any) => m?.role === "user") ?? input[input.length - 1]);
  if (input && typeof input === "object") {
    const o = input as Record<string, unknown>;
    for (const k of ["message", "brief", "text", "content", "input"]) if (k in o) return textOf(o[k]);
  }
  return "";
}

const labelOf = (expected: unknown): string =>
  typeof expected === "string" ? expected : textOf(expected) || JSON.stringify(expected ?? "");

export interface LiveCase { name: string; message: string; expected: string; dataset: string; version?: string; rowId: string }

const toCase = (dataset: string, version?: string) => (r: Row): LiveCase | null => {
  const message = textOf(r.input).trim();
  if (!message || r.expected == null || r.expected === "") return null;
  return {
    name: `live ${r.metadata?.name ?? r.id.slice(0, 8)}`,
    message,
    expected: labelOf((r.expected as any)?.topic ?? r.expected),
    dataset,
    rowId: r.id,
    ...(version ? { version } : {}),
  };
};

const labelled = async (dataset: string, pinEnv: string): Promise<LiveCase[]> => {
  const { rows: data, version } = await rows(dataset, pinEnv);
  return data.map(toCase(dataset, version)).filter((c): c is LiveCase => c !== null);
};

// A topic label is on_topic or off_topic, as a string or as { topic }. "Add to dataset" from a
// model span copies the span's output into expected, which is not a label: those rows are
// reported and skipped until you set expected to on_topic or off_topic.
const TOPIC_LABELS = new Set(["on_topic", "off_topic"]);

export async function liveTopicCases(): Promise<{ offTopic: LiveCase[]; onTopic: LiveCase[] }> {
  const all = await labelled("stay-on-topic-live", "STAY_ON_TOPIC_LIVE_VERSION");
  const cases = all.filter((c) => TOPIC_LABELS.has(c.expected));
  for (const c of all.filter((c) => !TOPIC_LABELS.has(c.expected))) {
    console.warn(`[live-datasets] stay-on-topic-live: skipped "${c.message.slice(0, 60)}": set its expected to on_topic or off_topic`);
  }
  return {
    offTopic: cases.filter((c) => c.expected === "off_topic"),
    onTopic: cases.filter((c) => c.expected === "on_topic"),
  };
}

export async function liveCoreCases(): Promise<LiveCase[]> {
  return labelled("core-live", "CORE_LIVE_VERSION");
}
