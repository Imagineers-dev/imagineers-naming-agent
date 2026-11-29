// STEP 16: a guardrail's shape, and how its YAML (agent/<name>.guardrail.yaml) is read and checked.
// Pure (no SDKs), so offline tests use it.
import { parse } from "yaml";

export type ProviderName = "jev" | "openai";

export interface GuardrailConfig {
  readonly name: string;
  readonly question: string;
  readonly answers: Readonly<Record<string, string>>;
  readonly block: Readonly<Record<string, number>>; // answer -> confidence it must exceed to block
  readonly reply: string;
  readonly timeout_ms: number;
  readonly provider: ProviderName;
  readonly models: Readonly<Record<ProviderName, string>>;
}

export function parseGuardrail(text: string, source: string): GuardrailConfig {
  const c = parse(text) as GuardrailConfig;
  const problems = [
    !c?.name && "name",
    !c?.question && "question",
    !(c?.answers && Object.keys(c.answers).length >= 2) && "answers (at least two)",
    !c?.block && "block",
    ...Object.keys(c?.block ?? {}).filter((a) => !(a in (c?.answers ?? {}))).map((a) => `block.${a} (not one of the answers)`),
    !c?.reply && "reply",
    !(c?.timeout_ms > 0) && "timeout_ms",
    !(c?.provider === "jev" || c?.provider === "openai") && "provider (jev or openai)",
  ].filter(Boolean);
  if (problems.length) throw new Error(`Guardrail ${source} is missing or has a bad: ${problems.join(", ")}`);
  return c;
}

// STAY_ON_TOPIC_PROVIDER, STAY_ON_TOPIC_SHADOW, ...: per-guardrail env names from its name.
export const envName = (g: GuardrailConfig, suffix: string) => `${g.name.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}_${suffix}`;

export const providerFor = (g: GuardrailConfig): ProviderName => {
  const p = process.env[envName(g, "PROVIDER")];
  return p === "openai" || p === "jev" ? p : g.provider;
};
