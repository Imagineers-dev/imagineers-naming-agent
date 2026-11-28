// STEP 1: the agent's runtime config. eve's `agent/agent.ts` slot.
// eve runs the model loop itself. We only say which model, and that it's Claude
// called directly with YOUR key: anthropic() reads ANTHROPIC_API_KEY from the environment
// (eve dev loads .env.local). No Claude Agent SDK, no AI Gateway.
// Evals lesson: the thing under test is one config file. Change it on purpose, one field at a time.
import { defineAgent } from "eve";
import { anthropic } from "eve/models/anthropic";

export default defineAgent({
  model: anthropic("claude-opus-5-5"),
});
