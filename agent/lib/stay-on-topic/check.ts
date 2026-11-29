// STEP 17: the guardrail's rule. The model recommends, this code decides:
//   on_topic                    -> allow: the agent names as usual
//   off_topic, confidence > 0.9 -> redirect: one warm line back to naming
//   anything else               -> ask: one follow-up question (unclear, unsure, timeout, error)
// No key for the chosen provider -> skipped: the guardrail is off and the agent runs as before.
// STAY_ON_TOPIC_SHADOW=1 keeps the verdict but always allows, so we can measure before we block.
// Evals lesson: a timeout is "unclear", not "blocked". A false block costs you a real user.
import { apiKey, decideTopic, provider, type TopicAnswer } from "./decide.js";

export type Action = "allow" | "redirect" | "ask";

export interface TopicVerdict {
  readonly action: Action; // what the agent does
  readonly wouldDo: Action; // what it would do without shadow mode
  readonly answer: TopicAnswer | "skipped" | "error";
  readonly confidence: number;
  readonly provider: string;
  readonly model: string;
  readonly ms: number;
  readonly shadow: boolean;
  readonly error?: string;
}

export const REDIRECT_THRESHOLD = 0.9;
const TIMEOUT_MS = Number(process.env.STAY_ON_TOPIC_TIMEOUT_MS ?? 3000);

export const REDIRECT_LINE =
  "I'm here to help you name your product, so tell me what you're building and who it's for, and I'll come back with five names.";
export const FOLLOW_UP_QUESTION = "Happy to help with a name. What are you naming, and who is it for?";

export const actionFor = (answer: TopicVerdict["answer"], confidence: number): Action =>
  answer === "on_topic" || answer === "skipped"
    ? "allow"
    : answer === "off_topic" && confidence > REDIRECT_THRESHOLD
      ? "redirect"
      : "ask";

export async function checkTopic(message: string): Promise<TopicVerdict> {
  const shadow = process.env.STAY_ON_TOPIC_SHADOW === "1";
  const p = provider();
  const started = Date.now();
  const done = (v: Omit<TopicVerdict, "action" | "wouldDo" | "ms" | "shadow">): TopicVerdict => {
    const wouldDo = actionFor(v.answer, v.confidence);
    return { ...v, wouldDo, action: shadow ? "allow" : wouldDo, ms: Date.now() - started, shadow };
  };

  if (!apiKey(p)) return done({ answer: "skipped", confidence: 0, provider: p, model: "", error: "no API key" });
  try {
    const d = await decideTopic(message, AbortSignal.timeout(TIMEOUT_MS));
    return done(d);
  } catch (error) {
    const reason = error instanceof Error ? error.name + ": " + error.message : String(error);
    return done({ answer: "error", confidence: 0, provider: p, model: "", error: reason.slice(0, 200) });
  }
}
