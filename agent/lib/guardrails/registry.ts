// STEP 31: every guardrail the agent runs. A guardrail is a YAML file at the agent's top level,
// agent/<name>.guardrail.yaml, beside instructions.md: config a non-coder can read and edit.
// Register it here with one line. (eve bundles the agent, so files are imported, not read from
// disk; and eve ignores extra folders in agent/, so the files sit at its top level.)
// evals/lib/eval-row.test.mts fails if an agent/*.guardrail.yaml file isn't registered.
import { parseGuardrail, type GuardrailConfig } from "./load.js";
import stayOnTopic from "../../stay-on-topic.guardrail.yaml?raw";

export const guardrails: readonly GuardrailConfig[] = [
  parseGuardrail(stayOnTopic, "agent/stay-on-topic.guardrail.yaml"),
];

export const guardrail = (name: string): GuardrailConfig => {
  const g = guardrails.find((x) => x.name === name);
  if (!g) throw new Error(`No guardrail named ${name} (agent/*.guardrail.yaml)`);
  return g;
};
