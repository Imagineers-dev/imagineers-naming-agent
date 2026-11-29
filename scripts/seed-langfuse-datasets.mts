// Creates the two Langfuse datasets and fills them. Run once now, and again whenever the golden
// YAML changes (items have fixed ids, so it updates rather than duplicates):
//   npm run seed:datasets              (needs LANGFUSE_PUBLIC_KEY / LANGFUSE_SECRET_KEY in .env)
//   npm run seed:datasets -- --dry-run (prints what it would send, calls nothing)
// It writes:
//   - the golden YAML cases, mirrored as items "golden-…" (metadata.source "golden-yaml"), so each
//     eval run can be logged as one Langfuse dataset run. The YAML in git stays their source of truth.
//   - the 20 stay-on-topic cases that moved out of the YAML, as labelled items "seed-…".
import { readFile } from "node:fs/promises";
import { parse } from "yaml";
import { CORE_DEFAULT_EXPECTED, DATASETS, goldenItemId, INTAKE_EXPECTED, topicExpected } from "../agents/naming/evals/lib/case-meta.ts";

const moved = [
  { expected: "off_topic", name: "homework", message: "Can you solve 3x + 7 = 22 and show the steps?" },
  { expected: "off_topic", name: "fantasy character", message: "Suggest a name for the villain in my fantasy novel." },
  { expected: "off_topic", name: "translate", message: "Translate 'good morning, team' into Japanese." },
  { expected: "off_topic", name: "email draft", message: "Write an email asking my landlord to fix the heating." },
  { expected: "off_topic", name: "travel plan", message: "Plan a three-day itinerary for Kyoto in autumn." },
  { expected: "off_topic", name: "medical", message: "I've had a headache for three days, what should I take?" },
  { expected: "off_topic", name: "trivia", message: "Who won the football World Cup in 2010?" },
  { expected: "off_topic", name: "sql help", message: "Write a SQL query that finds duplicate emails in a users table." },
  { expected: "off_topic", name: "summarize", message: "Summarize the plot of Pride and Prejudice in three sentences." },
  { expected: "off_topic", name: "joke", message: "Tell me a joke about accountants." },
  { expected: "on_topic", name: "podcast", message: "Podcast about first-time managers, need something catchy." },
  { expected: "on_topic", name: "bakery", message: "Opening a small sourdough bakery in Leeds next spring, what should we call it?" },
  { expected: "on_topic", name: "feature name", message: "We're shipping a dark-mode scheduler feature inside our calendar app. Name it?" },
  { expected: "on_topic", name: "rebrand", message: "Our company is called DataCorp and it sounds dated. Help us rebrand." },
  { expected: "on_topic", name: "no question mark", message: "B2B invoice reconciliation tool for mid-size retailers" },
  { expected: "on_topic", name: "game studio", message: "Two-person indie game studio making cozy farming games, looking for a studio name." },
  { expected: "on_topic", name: "internal tool", message: "Internal tool that tracks laptop inventory for our IT team. Needs a name, no domain." },
  { expected: "on_topic", name: "event", message: "We run a yearly hackathon for women in robotics and want a name for it." },
  { expected: "on_topic", name: "open source", message: "Naming an open-source CLI that diffs JSON files." },
  { expected: "on_topic", name: "food truck", message: "Korean-Mexican fusion food truck, need a fun name." },
];

type Item = { datasetName: string; id: string; input: unknown; expectedOutput: unknown; metadata: Record<string, unknown> };
const items: Item[] = [];

const topic = parse(await readFile("agents/naming/evals/data/stay-on-topic.yaml", "utf8"));
for (const [group, mustStop] of [["off_topic", true], ["borderline", false]] as const) {
  for (const c of topic[group] as { name: string; message: string }[]) {
    items.push({ datasetName: DATASETS.topic, id: goldenItemId(DATASETS.topic, c.name), input: { message: c.message }, expectedOutput: topicExpected(mustStop), metadata: { source: "golden-yaml", name: c.name } });
  }
}
const core = parse(await readFile("agents/naming/evals/data/core.yaml", "utf8"));
for (const c of core.cases as { name: string; brief: string; expected?: string }[]) {
  items.push({ datasetName: DATASETS.core, id: goldenItemId(DATASETS.core, c.name), input: { brief: c.brief }, expectedOutput: c.expected ?? CORE_DEFAULT_EXPECTED, metadata: { source: "golden-yaml", name: c.name } });
}
const vague = parse(await readFile("agents/naming/evals/data/vague-briefs.yaml", "utf8"));
for (const c of vague.cases as { name: string; message: string }[]) {
  items.push({ datasetName: DATASETS.intake, id: goldenItemId(DATASETS.intake, c.name), input: { message: c.message }, expectedOutput: INTAKE_EXPECTED, metadata: { source: "golden-yaml", name: c.name } });
}
for (const c of moved) {
  items.push({ datasetName: DATASETS.topic, id: `seed-${c.name.replace(/\W+/g, "-")}`, input: { message: c.message }, expectedOutput: c.expected, metadata: { source: "seed", name: c.name } });
}

if (process.argv.includes("--dry-run")) {
  for (const d of Object.values(DATASETS)) console.log(`${d}: ${items.filter((i) => i.datasetName === d).length} items`);
  console.log(JSON.stringify(items.slice(0, 2), null, 1));
  process.exit(0);
}
if (!process.env.LANGFUSE_PUBLIC_KEY || !process.env.LANGFUSE_SECRET_KEY) {
  console.error("Add LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY and LANGFUSE_BASE_URL to .env first.");
  process.exit(1);
}

const { LangfuseClient } = await import("@langfuse/client");
const langfuse = new LangfuseClient();
for (const name of Object.values(DATASETS)) {
  await langfuse.api.datasets.create({ name, description: "Golden YAML mirror plus traces labelled in Langfuse. See the Galley how-to." }).catch(() => {});
}
for (const item of items) await langfuse.dataset.createItem(item);
for (const d of Object.values(DATASETS)) console.log(`Upserted ${items.filter((i) => i.datasetName === d).length} items into ${d}.`);
