// STEP 31: every guardrail the agent runs. A guardrail is a YAML file in ./config; register it
// here with one line. (eve bundles the agent, so files are imported, not read from disk.)
// evals/lib/eval-row.test.mts fails if a YAML file in ./config isn't registered.
import { parseGuardrail, type GuardrailConfig } from "./config.js";
import stayOnTopic from "./config/stay-on-topic.yaml?raw";

export const guardrails: readonly GuardrailConfig[] = [
  parseGuardrail(stayOnTopic, "config/stay-on-topic.yaml"),
];

export const guardrail = (name: string): GuardrailConfig => {
  const g = guardrails.find((x) => x.name === name);
  if (!g) throw new Error(`No guardrail named ${name} in agent/lib/guardrails/config`);
  return g;
};
