// STEP 19: every guardrail in guardrails/ runs before the agent names anything.
// The check itself runs once per turn in lib/guardrails/turn-check.ts, and agent.ts reads the
// same result to pick the model. A confident "reply" answer never reaches Claude: the fixed-reply
// model answers with the config's message (see agent.ts), so this instruction has nothing to add.
// A "pass" answer with a hint (stay-on-topic's unclear) adds that hint for this turn; anything
// else changes nothing.
// Evals lesson: each guardrail is measured on its own (evals/stay-on-topic.eval.ts), apart from naming.
import { defineDynamic } from "eve";
import { defineInstructions } from "eve/instructions";
import { turnCheck } from "../lib/guardrails/turn-check.js";

export default defineDynamic(async (ctx) => {
  const check = await turnCheck(ctx);
  if (check.redirect || check.hints.length === 0) return null;
  return defineInstructions({ content: check.hints.join("\n\n") });
});
