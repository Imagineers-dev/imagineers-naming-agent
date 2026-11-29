// Offline test for how the page reads a reply (npm run test:ui at the repo root).
// A reply is shown as name cards only when it is a list of names; anything else is a message.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readIdeas, replyParagraphs } from "./src/reply.ts";

test("five bold names become five cards", () => {
  const reply = ["Here are five:", "", "1. **Veggora**: fresh kits", "2. **Plantry**: pantry", "3. **Leafly**: x", "4. **Sprigo**: y", "5. **Kindle Kitchen**: z"].join("\n");
  assert.deepEqual(readIdeas(reply).map((i) => i.name), ["Veggora", "Plantry", "Leafly", "Sprigo", "Kindle Kitchen"]);
  assert.equal(readIdeas(reply)[0]!.why, "fresh kits");
});

test("an explanation with a bold heading is not a name card", () => {
  // What the deployed agent sent for "Why are some of you different?" on 2026-11-29.
  const reply = "That depends on what you mean.\n\n1. **Different setups:**\nThe same underlying model can be given different instructions for different jobs.";
  assert.deepEqual(readIdeas(reply), []);
  assert.deepEqual(replyParagraphs(reply), [
    "That depends on what you mean.",
    "Different setups: The same underlying model can be given different instructions for different jobs.",
  ]);
});

test("one bold item, a question, or long bold text is not a list of names", () => {
  assert.deepEqual(readIdeas("1. **Veggora**: only one"), []);
  assert.deepEqual(readIdeas("1. **What does it do?**\n2. **Who is it for?**"), []);
  assert.deepEqual(readIdeas("- **A much longer bold phrase here**\n- **Another long bold phrase here**"), []);
});

test("the redirect stays one paragraph", () => {
  const r = "I'm here to help you name your product, so tell me what you're building and who it's for, and I'll come back with five names.";
  assert.deepEqual(replyParagraphs(r), [r]);
});
