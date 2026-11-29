// The stay-on-topic verdict for one session, as the agent logged it. The agent writes every
// verdict to .eve/stay-on-topic/verdicts.jsonl; Vite serves the latest one for a session at
// /bench/verdict (see vite.config.ts). The page only reads it, it never runs the check itself.
import { Schema } from "effect";

export const Verdict = Schema.Struct({
  action: Schema.String,
  wouldDo: Schema.String,
  answer: Schema.String,
  confidence: Schema.Number,
  provider: Schema.String,
  model: Schema.String,
  ms: Schema.Number,
  shadow: Schema.Boolean,
});
export type Verdict = typeof Verdict.Type;

export const fetchVerdict = async (sessionId: string): Promise<Verdict | null> => {
  const res = await fetch(`/bench/verdict?session=${encodeURIComponent(sessionId)}`);
  if (!res.ok) return null;
  const v = (await res.json()) as Verdict | null;
  return v === null
    ? null
    : {
        action: v.action, wouldDo: v.wouldDo, answer: v.answer, confidence: v.confidence,
        provider: v.provider, model: v.model, ms: v.ms, shadow: v.shadow,
      };
};
