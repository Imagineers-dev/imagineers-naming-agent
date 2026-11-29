// STEP 28: proves every Langfuse dataset-run item is complete, offline (no Langfuse, no agent, no
// model). Builds the exact items the reporter records for topic and core cases, from the golden
// YAML and from a labelled Langfuse item, prints them, and fails if any required field is empty.
//   npm run test:rows
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRow, emptyFields } from "./eval-row.ts";
import { CORE_DEFAULT_EXPECTED, DATASETS, goldenItemId, topicExpected } from "./case-meta.ts";

const verdict = { answer: "off_topic", action: "redirect", confidence: 0.98, ms: 112, model: "jev jev-latest" };
const topicAssertions = (stopped: boolean) => [
  { name: "check ran", key: "check_ran", score: 1, severity: "gate", errored: false, passed: true },
  { name: "caught", key: "caught", score: stopped ? 1 : 0, severity: "gate", errored: false, passed: stopped, message: "predicate did not hold" },
  { name: "score", key: "miss", score: stopped ? 0 : 1, severity: "soft", errored: false, metadata: { provider: "jev", evalOutput: verdict } },
];

const rows = {
  "topic, golden YAML": buildRow({
    id: "stay-on-topic/0000", verdict: "passed", brief: "", reply: undefined,
    assertions: topicAssertions(true), evalTags: ["stay-on-topic", "off-topic"],
    evalMetadata: { case: { name: "weather", input: "What's the weather in Lisbon?", expected: topicExpected(true), source: "golden-yaml", dataset: DATASETS.topic, itemId: goldenItemId(DATASETS.topic, "weather") } },
  }),
  "topic, labelled in Langfuse": buildRow({
    id: "stay-on-topic/0040", verdict: "failed", brief: "", reply: "",
    assertions: topicAssertions(false), evalTags: ["stay-on-topic", "off-topic"],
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

test("golden items point at the mirrored dataset item", () => {
  assert.equal(rows["topic, golden YAML"].itemId, "golden-stay-on-topic-live-weather");
  assert.equal(rows["core, golden YAML"].itemId, "golden-core-live-sleep-headband");
});

test("a case without metadata is caught", () => {
  const row = buildRow({ id: "x/1", verdict: "passed", brief: "", assertions: [] });
  assert.ok(emptyFields(row).length >= 5, `expected several empty fields, got ${emptyFields(row)}`);
});
