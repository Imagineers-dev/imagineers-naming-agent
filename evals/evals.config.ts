// STEP 2: settings every eval shares. eve requires exactly one of these at the root of evals/.
// The judge is a DIFFERENT model from the agent (Sonnet judges Opus), called with your
// Anthropic key, so you don't need eve's default judge or an AI Gateway account.
// Evals lesson: keep the judge separate from the thing it grades.
import { defineEvalConfig } from "eve/evals";
import { anthropic } from "@ai-sdk/anthropic";

export default defineEvalConfig({
  judge: { model: anthropic.evaluationModel("claude-sonnet-5-5") },
});
