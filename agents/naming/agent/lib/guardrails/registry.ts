// STEP 31: loads and checks every guardrail config in agents/naming/guardrails/<name>/guardrail.yaml.
// The list of files is generated (./generated.ts, by scripts/gen-guardrails.mjs) because eve's
// bundler can't list a folder; adding a guardrail is just adding its folder. The agent's
// instruction and the eval both read guardrails from here.
import { guardrailFiles } from "./generated.js";
import { parseGuardrail, type GuardrailConfig } from "./load.js";

export const guardrails: readonly GuardrailConfig[] = Object.entries(guardrailFiles).map(([name, text]) =>
  parseGuardrail(text, `agents/naming/guardrails/${name}/guardrail.yaml`),
);

export const guardrail = (name: string): GuardrailConfig => {
  const g = guardrails.find((x) => x.name === name);
  if (!g) throw new Error(`No guardrail named ${name} in agents/naming/guardrails/`);
  return g;
};
