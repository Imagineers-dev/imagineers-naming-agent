// STEP 21: put each verdict in Braintrust as its own span, named "stay-on-topic", with the message
// as input and the verdict as output. In Braintrust's Logs you can open it, set "expected"
// (on_topic or off_topic) and use "Add to dataset" -> stay-on-topic-live. The eval pulls that
// dataset in (evals/lib/live-datasets.ts). No BRAINTRUST_API_KEY -> nothing is sent.
// Evals lesson: a trace becomes a test case only when a person says what should have happened.
import type { TopicVerdict } from "./check.js";

export async function traceVerdict(message: string, verdict: TopicVerdict, ids: { sessionId: string; turnId: string }) {
  if (!process.env.BRAINTRUST_API_KEY) return;
  try {
    const { traced } = await import("braintrust");
    await traced(
      (span) =>
        span.log({
          input: { message },
          output: { answer: verdict.answer, action: verdict.wouldDo, confidence: verdict.confidence },
          metadata: { ...ids, provider: verdict.provider, model: verdict.model, ms: verdict.ms, shadow: verdict.shadow },
        }),
      { name: "stay-on-topic", type: "function" },
    );
  } catch {
    // Tracing must never break a founder's turn.
  }
}
