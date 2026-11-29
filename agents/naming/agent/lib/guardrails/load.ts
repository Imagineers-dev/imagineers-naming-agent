// STEP 16: a guardrail's shape, and how its YAML (agents/naming/guardrails/<name>/guardrail.yaml)
// is read and checked. Pure (no SDKs), so offline tests use it.
import { parse } from "yaml";

export type ProviderName = "jev" | "openai";

// What happens when the model gives one answer.
export interface Outcome {
  readonly means: string; // the rubric line the model judges against
  readonly then: "pass" | "reply";
  readonly min_confidence?: number; // for reply: only above this; below it the message passes
  readonly message?: string; // for reply: what the founder sees
  readonly hint?: string; // for pass: extra guidance for the agent on this turn; for reply: the
  // guidance when it passes because confidence was below min_confidence
}

export interface GuardrailConfig {
  readonly name: string;
  readonly question: string;
  readonly answers: Readonly<Record<string, Outcome>>;
  readonly timeout_ms: number;
  readonly provider: ProviderName;
  readonly models: Readonly<Record<ProviderName, string>>;
}

export function parseGuardrail(text: string, source: string): GuardrailConfig {
  const c = parse(text) as GuardrailConfig;
  const answers = Object.entries(c?.answers ?? {});
  const problems = [
    !c?.name && "name",
    !c?.question && "question",
    answers.length < 2 && "answers (at least two)",
    ...answers.flatMap(([a, o]) => [
      !o?.means && `answers.${a}.means`,
      !(o?.then === "pass" || o?.then === "reply") && `answers.${a}.then (pass or reply)`,
      o?.then === "reply" && !o.message && `answers.${a}.message (needed for reply)`,
      o?.then === "reply" && o.min_confidence !== undefined && !(o.min_confidence >= 0 && o.min_confidence < 1) && `answers.${a}.min_confidence (0 to 1)`,
    ]),
    !(c?.timeout_ms > 0) && "timeout_ms",
    !(c?.provider === "jev" || c?.provider === "openai") && "provider (jev or openai)",
  ].filter(Boolean);
  if (problems.length) throw new Error(`Guardrail ${source} is missing or has a bad: ${problems.join(", ")}`);
  return c;
}

// The rubric the decision model sees: each answer and what it means.
export const criteria = (g: GuardrailConfig): Record<string, string> =>
  Object.fromEntries(Object.entries(g.answers).map(([a, o]) => [a, o.means]));

// STAY_ON_TOPIC_PROVIDER, STAY_ON_TOPIC_SHADOW, ...: per-guardrail env names from its name.
export const envName = (g: GuardrailConfig, suffix: string) => `${g.name.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}_${suffix}`;

export const providerFor = (g: GuardrailConfig): ProviderName => {
  const p = process.env[envName(g, "PROVIDER")];
  return p === "openai" || p === "jev" ? p : g.provider;
};
