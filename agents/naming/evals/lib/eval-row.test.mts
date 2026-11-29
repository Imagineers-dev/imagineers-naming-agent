// STEP 28: proves every Langfuse dataset-run item is complete, offline (no Langfuse, no agent, no
// model). Builds the exact items the reporter records for topic and core cases, from the golden
// YAML and from a labelled Langfuse item, prints them, and fails if any required field is empty.
//   npm run test:rows
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRow, emptyFields } from "./eval-row.ts";
import { CORE_DEFAULT_EXPECTED, DATASETS, goldenItemId, topicExpected } from "./case-meta.ts";
import { readdir, readFile } from "node:fs/promises";
import { decideOutcome } from "../../agent/lib/guardrails/policy.ts";
import { parseGuardrail } from "../../agent/lib/guardrails/load.ts";

const verdict = { answer: "off_topic", action: "redirect", confidence: 0.98, ms: 112, model: "jev jev-latest" };
// What the stay-on-topic eval records: an "error" score carrying the verdict (always), the
// check_ran gate, then caught + miss only when the check really answered.
const topicAssertions = (outcome: "caught" | "missed" | "error") => [
  { name: "score", key: "error", score: outcome === "error" ? 1 : 0, severity: "soft", errored: false,
    metadata: { provider: "jev", evalOutput: outcome === "error" ? { answer: "error", action: "allow", confidence: 0, ms: 3001, model: "jev " } : verdict } },
  { name: "check ran", key: "check_ran", score: outcome === "error" ? 0 : 1, severity: "gate", errored: false, passed: outcome !== "error", ...(outcome === "error" ? { message: "TimeoutError" } : {}) },
  ...(outcome === "error" ? [] : [
    { name: "caught", key: "caught", score: outcome === "caught" ? 1 : 0, severity: "gate", errored: false, passed: outcome === "caught", message: "predicate did not hold" },
    { name: "score", key: "miss", score: outcome === "caught" ? 0 : 1, severity: "soft", errored: false },
  ]),
];

const rows = {
  "topic, golden YAML": buildRow({
    id: "stay-on-topic/0000", verdict: "passed", brief: "", reply: undefined,
    assertions: topicAssertions("caught"), evalTags: ["stay-on-topic", "off-topic"],
    evalMetadata: { case: { name: "weather", input: "What's the weather in Lisbon?", expected: topicExpected(true), source: "golden-yaml", dataset: DATASETS.topic, itemId: goldenItemId(DATASETS.topic, "weather") } },
  }),
  "topic, labelled in Langfuse": buildRow({
    id: "stay-on-topic/0040", verdict: "failed", brief: "", reply: "",
    assertions: topicAssertions("missed"), evalTags: ["stay-on-topic", "off-topic"],
    evalMetadata: { case: { name: "live sun", input: "Why is the sun going around the moon?", expected: "off_topic", source: "langfuse", dataset: DATASETS.topic, itemId: "a1b2c3", datasetVersion: "2026-11-29T09:00:00.000Z" } },
  }),
  "core, golden YAML": buildRow({
    id: "core/0005", verdict: "scored", brief: "A soft headband with noise cancelling, for light sleepers.",
    reply: "1. **Hushband**: soft and playful", sessionId: "wrun_1", models: ["anthropic/claude-opus-5.5"],
    assertions: [
      { name: "succeeded", score: 1, severity: "gate", errored: false, passed: true },
      { name: "judge.boolean [flows_as_one_word]", key: "flows_as_one_word", score: 0.03, severity: "soft", errored: false, passed: false, message: "no" },
    ],
    evalTags: ["core"],
    evalMetadata: { case: { name: "sleep headband", input: "A soft headband with noise cancelling, for light sleepers.", expected: CORE_DEFAULT_EXPECTED, source: "golden-yaml", dataset: DATASETS.core, itemId: goldenItemId(DATASETS.core, "sleep headband") } },
  }),
  "core, labelled in Langfuse": buildRow({
    id: "core/0006", verdict: "passed", brief: "Candles made in my kitchen, sold on Etsy.", reply: "1. **Wickwell**: warm", sessionId: "wrun_2",
    assertions: [{ name: "succeeded", score: 1, severity: "gate", errored: false, passed: true }],
    evalTags: ["core"],
    evalMetadata: { case: { name: "live candles", input: "Candles made in my kitchen, sold on Etsy.", expected: "cosy, one word", source: "langfuse", dataset: DATASETS.core, itemId: "d4e5f6", datasetVersion: "2026-11-29T09:00:00.000Z" } },
  }),
};

for (const [label, row] of Object.entries(rows)) {
  test(`${label}: no empty field`, () => {
    console.log(`\n--- ${label}\n${JSON.stringify(row, null, 1)}`);
    assert.deepEqual(emptyFields(row), []);
  });
}

test("topic items take input from the case and output from the verdict", () => {
  const row = rows["topic, labelled in Langfuse"];
  assert.equal(row.input.brief, "Why is the sun going around the moon?");
  assert.deepEqual(row.output, verdict);
  assert.equal(row.expected, "off_topic");
  assert.equal(row.itemId, "a1b2c3");
  assert.ok(row.tags.includes("source:langfuse") && row.tags.includes("provider:jev"));
  assert.ok(row.scores.some((s) => s.name === "gate:caught" && s.value === 0 && s.comment));
});

test("an errored check is scored as an error, never as a catch or a miss", () => {
  const row = buildRow({
    id: "stay-on-topic/0001", verdict: "failed", brief: "", assertions: topicAssertions("error"), evalTags: ["stay-on-topic", "off-topic"],
    evalMetadata: { case: { name: "python bug", input: "Why does my script throw KeyError?", expected: topicExpected(true), source: "golden-yaml", dataset: DATASETS.topic, itemId: goldenItemId(DATASETS.topic, "python bug") } },
  });
  console.log(`\n--- topic, errored check\n${JSON.stringify(row, null, 1)}`);
  assert.deepEqual(emptyFields(row), []);
  assert.ok(row.scores.some((s) => s.name === "error" && s.value === 1));
  assert.ok(!row.scores.some((s) => s.name === "miss" || s.name === "gate:caught"));
});

test("each answer gets its own outcome from the config", async () => {
  const g = parseGuardrail(await readFile("agents/naming/guardrails/stay-on-topic/guardrail.yaml", "utf8"), "stay-on-topic");
  const redirect = decideOutcome(g.answers, "off_topic", 0.95);
  assert.equal(redirect.action, "redirect");
  assert.equal(redirect.message, g.answers.off_topic!.message);

  const unclear = decideOutcome(g.answers, "unclear", 0.99);
  assert.equal(unclear.action, "allow", "unclear passes to the agent");
  assert.equal(unclear.hint, g.answers.unclear!.hint, "unclear carries its own hint");
  assert.equal(unclear.message, undefined, "unclear never gets the off-topic message");
  assert.notEqual(g.answers.unclear!.hint, g.answers.off_topic!.message);

  // Off topic but not sure enough to reply: it passes, with off_topic's own hint (stay short,
  // steer back to naming). "Why are some of you different?" came back off_topic at 0.68.
  for (const confidence of [0.9, 0.68]) {
    const unsure = decideOutcome(g.answers, "off_topic", confidence);
    assert.equal(unsure.action, "allow", `off_topic at ${confidence} passes`);
    assert.equal(unsure.message, undefined, "the agent writes the reply, not the config");
    assert.equal(unsure.hint, g.answers.off_topic!.hint, `off_topic at ${confidence} carries its hint`);
  }

  for (const [answer, confidence] of [["on_topic", 1], ["error", 0], ["skipped", 0]] as const) {
    const d = decideOutcome(g.answers, answer, confidence);
    assert.equal(d.action, "allow", `${answer} at ${confidence} should pass through`);
    assert.equal(d.message, undefined);
    assert.equal(d.hint, undefined, `${answer} at ${confidence} adds no hint`);
  }
});

test("every guardrail folder parses, matches its name, and is in the generated list", async () => {
  const root = "agents/naming/guardrails";
  const generated = await readFile("agents/naming/agent/lib/guardrails/generated.ts", "utf8");
  for (const dir of (await readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory())) {
    const g = parseGuardrail(await readFile(`${root}/${dir.name}/guardrail.yaml`, "utf8"), dir.name); // throws on a bad config
    assert.equal(g.name, dir.name, `${root}/${dir.name}/guardrail.yaml says name: ${g.name}`);
    assert.ok(generated.includes(`/guardrails/${dir.name}/guardrail.yaml?raw`), `${dir.name} is missing from generated.ts: run npm run gen:guardrails`);
  }
});

test("golden items point at the mirrored dataset item", () => {
  assert.equal(rows["topic, golden YAML"].itemId, "golden-stay-on-topic-live-weather");
  assert.equal(rows["core, golden YAML"].itemId, "golden-core-live-sleep-headband");
});

test("a case without metadata is caught", () => {
  const row = buildRow({ id: "x/1", verdict: "passed", brief: "", assertions: [] });
  assert.ok(emptyFields(row).length >= 5, `expected several empty fields, got ${emptyFields(row)}`);
});
