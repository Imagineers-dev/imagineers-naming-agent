// STEP 17: the generic runner. For one guardrail and one message: ask the configured decision
// model, then look up what the config says that answer does. The model recommends, the config
// decides: pass, reply with the answer's message, or pass with a hint for the agent.
//   no key for the provider -> "skipped" (guardrail off, message passes)
//   timeout or failed call  -> "error"   (fails open, message passes; scored on its own in evals)
//   <NAME>_SHADOW=1         -> verdict kept, but always "allow" (measure before you block)
// Evals lesson: block only what you're sure of. A false block costs a real user, and an error is
// not a decision, so it must never count as one.
import { criteria, envName, providerFor, type GuardrailConfig } from "./load.js";
import { decideOutcome, type Action } from "./policy.js";
import { jev } from "./providers/jev.js";
import { openai } from "./providers/openai.js";

const providers = { jev, openai } as const;

export interface Verdict {
  readonly guardrail: string;
  readonly action: Action; // what the agent does
  readonly wouldDo: Action; // what it would do without shadow mode
  readonly answer: string; // one of the config's answers, or "skipped" / "error"
  readonly confidence: number;
  readonly provider: string;
  readonly model: string;
  readonly ms: number;
  readonly shadow: boolean;
  readonly message?: string; // for a redirect: what the founder sees
  readonly hint?: string; // for a pass: extra guidance for the agent this turn
  readonly error?: string;
}

export async function runGuardrail(g: GuardrailConfig, message: string): Promise<Verdict> {
  const shadow = process.env[envName(g, "SHADOW")] === "1";
  const provider = providers[providerFor(g)];
  const model = g.models[providerFor(g)];
  const started = Date.now();
  const done = (v: { answer: string; confidence: number; model: string; error?: string }): Verdict => {
    const d = decideOutcome(g.answers, v.answer, v.confidence);
    // Shadow mode records what would happen but changes nothing: no reply, no hint.
    const effect = shadow ? {} : { ...(d.message ? { message: d.message } : {}), ...(d.hint ? { hint: d.hint } : {}) };
    return { guardrail: g.name, ...v, provider: provider.name, wouldDo: d.action, action: shadow ? "allow" : d.action, ms: Date.now() - started, shadow, ...effect };
  };

  if (!provider.apiKey()) return done({ answer: "skipped", confidence: 0, model: "", error: "no API key" });
  try {
    return done(await provider.decide({ question: g.question, answers: criteria(g), message, model, signal: AbortSignal.timeout(g.timeout_ms) }));
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    return done({ answer: "error", confidence: 0, model, error: reason.slice(0, 200) });
  }
}
