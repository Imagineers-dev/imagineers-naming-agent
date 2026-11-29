// STEP 1: the agent's runtime config. eve's `agent/agent.ts` slot.
// eve runs the model loop itself. We only say which model, and that it's Claude
// called directly with YOUR key: anthropic() reads ANTHROPIC_API_KEY from the environment
// (eve dev loads .env.local). No Claude Agent SDK, no AI Gateway.
// STEP 35: the model is picked per turn. The guardrails run first (lib/guardrails/turn-check.ts);
// a confident off-topic message gets the fixed-reply model, which answers with the config's
// redirect and calls no LLM. Every other message gets Claude, as before.
// Evals lesson: the thing under test is one config file. Change it on purpose, one field at a time.
import { defineAgent, defineDynamic } from "eve";
import { anthropic } from "eve/models/anthropic";
import { turnCheck } from "./lib/guardrails/turn-check.js";
import { fixedReplyModel } from "./lib/guardrails/fixed-reply-model.js";

export default defineAgent({
  model: defineDynamic(async (ctx) => {
    const check = await turnCheck(ctx);
    return check.redirect
      ? { model: fixedReplyModel(check.redirect), modelContextWindowTokens: 1_000_000 }
      : anthropic("claude-opus-5-5");
  }),
});
