// STEP 34: a "model" that only says one thing. When a guardrail confidently redirects, agent.ts
// gives eve this instead of Claude. eve runs the turn as usual (so it saves the founder's message
// and this reply in the session history), but the reply is the config's message, written in
// process: no network, no tokens, no LLM. It is the same pattern as the OpenAI Agents SDK
// tripwire or NeMo input rails, done inside eve's own turn so the history stays whole.
// The model id below shows up on eve's model.started event, which is how the fast-redirect
// eval proves no LLM ran.
// Evals lesson: a guardrail decision should cost what the check costs, not a whole agent turn.
import type { LanguageModelV4, LanguageModelV4GenerateResult } from "@ai-sdk/provider";

export const FIXED_REPLY_PROVIDER = "naming-agent";
export const FIXED_REPLY_MODEL_ID = "guardrail-fixed-reply";
// What eve's model.started event reports for it: "<provider>/<model id>".
export const FIXED_REPLY_EVENT_ID = `${FIXED_REPLY_PROVIDER}/${FIXED_REPLY_MODEL_ID}`;

const NO_TOKENS = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

export function fixedReplyModel(text: string): LanguageModelV4 {
  const result = (): LanguageModelV4GenerateResult => ({
    content: [{ type: "text", text }],
    finishReason: { unified: "stop", raw: undefined },
    usage: NO_TOKENS,
    response: { id: `fixed-${Date.now()}`, modelId: FIXED_REPLY_MODEL_ID, timestamp: new Date() },
    warnings: [],
  });
  return {
    specificationVersion: "v4",
    provider: FIXED_REPLY_PROVIDER,
    modelId: FIXED_REPLY_MODEL_ID,
    supportedUrls: {},
    doGenerate: async () => result(),
    doStream: async () => {
      const r = result();
      return {
        stream: new ReadableStream({
          start(c) {
            c.enqueue({ type: "stream-start", warnings: [] });
            c.enqueue({ type: "response-metadata", ...r.response });
            c.enqueue({ type: "text-start", id: "t0" });
            c.enqueue({ type: "text-delta", id: "t0", delta: text });
            c.enqueue({ type: "text-end", id: "t0" });
            c.enqueue({ type: "finish", finishReason: r.finishReason, usage: r.usage });
            c.close();
          },
        }),
      };
    },
  };
}
