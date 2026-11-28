// STEP 2: settings every eval shares. eve requires exactly one of these at the root of evals/.
// The judge is a DIFFERENT model from the agent (Sonnet judges Opus), called with your
// Anthropic key, so you don't need eve's default judge or an AI Gateway account.
// Evals lesson: keep the judge separate from the thing it grades.
import { defineEvalConfig } from "eve/evals";
import { anthropic } from "@ai-sdk/anthropic";
import { richBraintrustReporter } from "./lib/braintrust-reporter.js";

// STEP 13: ship every run to Braintrust. eve still runs and scores everything; the reporter
// only uploads the results as one Braintrust "experiment" per run, so you can compare runs.
// It switches on once BRAINTRUST_API_KEY is in .env; without it, evals run exactly as before.
// Skip one upload with:  npx eve eval core --skip-report
// The reporter is our own (STEP 15, evals/lib/braintrust-reporter.ts) so each row also shows
// its model calls, tool calls, tokens and cost.
// Evals lesson: one score means little; the change between two runs is what you act on.
const braintrust = process.env.BRAINTRUST_API_KEY
  ? [richBraintrustReporter({ projectName: "naming-agent" })]
  : [];

export default defineEvalConfig({
  judge: { model: anthropic.evaluationModel("claude-sonnet-5-5") },
  reporters: braintrust,
});
