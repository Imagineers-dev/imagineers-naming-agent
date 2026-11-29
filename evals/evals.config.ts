// STEP 2: settings every eval shares. eve requires exactly one of these at the root of evals/.
// The judge is a DIFFERENT model from the agent (Sonnet judges Opus), called with your
// Anthropic key, so you don't need eve's default judge or an AI Gateway account.
// Evals lesson: keep the judge separate from the thing it grades.
import { defineEvalConfig } from "eve/evals";
import { anthropic } from "@ai-sdk/anthropic";
import { langfuseReporter } from "./lib/langfuse-reporter.js";

// STEP 13: log every run to Langfuse as dataset runs (evals/lib/langfuse-reporter.ts). eve still
// runs and scores everything; the reporter only records the results. It switches on once
// LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY are in .env. Skip one upload with --skip-report.
// Evals lesson: one score means little; the change between two runs is what you act on.
const reporters =
  process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY ? [langfuseReporter()] : [];

export default defineEvalConfig({
  judge: { model: anthropic.evaluationModel("claude-sonnet-5-5") },
  reporters,
});
