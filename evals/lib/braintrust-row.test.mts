// STEP 28: proves every Braintrust experiment row is complete, offline (no Braintrust, no agent,
// no model). Builds the exact rows the reporter sends for topic and core cases, from golden YAML
// and from a Braintrust dataset, prints them, and fails if any required field is empty.
//   npm run test:rows
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRow, emptyFields } from "./braintrust-row.ts";

const topicVerdict = { answer: "off_topic", action: "redirect", confidence: 0.98, ms: 112, model: "jev jev-latest" };
const topicAssertions = (stopped: boolean) => [
  { name: "check ran", key: "check_ran", score: 1, severity: "gate", errored: false, passed: true },
  { name: "caught", key: "caught", score: stopped ? 1 : 0, severity: "gate", errored: false, passed: stopped },
  { name: "score", key: "miss", score: stopped ? 0 : 1, severity: "soft", errored: false, metadata: { provider: "jev", evalOutput: topicVerdict } },
];

const cases = {
  "topic, golden YAML": buildRow({
    id: "stay-on-topic/0000", verdict: "passed", brief: "", reply: undefined,
    assertions: topicAssertions(true), evalTags: ["stay-on-topic", "off-topic"],
    evalMetadata: { case: { name: "weather", input: "What's the weather in Lisbon?", expected: { topic: "off_topic", outcome: "redirect or ask, no names" }, source: "golden-yaml" } },
  }),
  "topic, Braintrust dataset": buildRow({
    id: "stay-on-topic/0040", verdict: "failed", brief: "", reply: "",
    assertions: topicAssertions(false), evalTags: ["stay-on-topic", "off-topic"],
    evalMetadata: { case: { name: "live sun", input: "Why is the sun going around the moon?", expected: { topic: "off_topic", outcome: "redirect or ask, no names" }, source: "braintrust", dataset: "stay-on-topic-live", datasetVersion: "1000198290987745771", datasetRowId: "436bc36c" } },
  }),
  "core, golden YAML": buildRow({
    id: "core/0005", verdict: "scored", brief: "A soft headband with noise cancelling, for light sleepers.",
    reply: "1. **Hushband**: soft and playful", sessionId: "wrun_1", models: ["anthropic/claude-opus-5.5"], traceIds: ["fee9"],
    assertions: [
      { name: "succeeded", score: 1, severity: "gate", errored: false, passed: true },
      { name: "judge.boolean [flows_as_one_word]", key: "flows_as_one_word", score: 0.03, severity: "soft", errored: false, passed: false, message: "no" },
    ],
    evalTags: ["core"],
    evalMetadata: { case: { name: "sleep headband", input: "A soft headband with noise cancelling, for light sleepers.", expected: "5 names, each one coined word that flows", source: "golden-yaml" } },
  }),
  "core, Braintrust dataset": buildRow({
    id: "core/0006", verdict: "passed", brief: "Candles made in my kitchen, sold on Etsy.",
    reply: "1. **Wickwell**: warm", sessionId: "wrun_2",
    assertions: [{ name: "succeeded", score: 1, severity: "gate", errored: false, passed: true }],
    evalTags: ["core"],
    evalMetadata: { case: { name: "live candles", input: "Candles made in my kitchen, sold on Etsy.", expected: "cosy, one word", source: "braintrust", dataset: "core-live", datasetVersion: "100019829", datasetRowId: "abc" } },
  }),
};

for (const [label, row] of Object.entries(cases)) {
  test(`${label}: no empty field`, () => {
    console.log(`\n--- ${label}\n${JSON.stringify(row, null, 1)}`);
    assert.deepEqual(emptyFields(row), []);
  });
}

test("topic rows take input from the case and output from the verdict", () => {
  const row = cases["topic, Braintrust dataset"];
  assert.equal(row.input.brief, "Why is the sun going around the moon?");
  assert.deepEqual(row.output, topicVerdict);
  assert.deepEqual(row.expected, { topic: "off_topic", outcome: "redirect or ask, no names" });
  assert.ok(row.tags.includes("source:braintrust") && row.tags.includes("provider:jev"));
  assert.equal(row.metadata.datasetVersion, "1000198290987745771");
});

test("a case without metadata is caught", () => {
  const row = buildRow({ id: "x/1", verdict: "passed", brief: "", assertions: [] });
  assert.ok(emptyFields(row).length >= 4, `expected several empty fields, got ${emptyFields(row)}`);
});
