// STEP 21: each stay-on-topic verdict as its own OTel span, "stay-on-topic", inside the turn's
// trace. Langfuse shows it as an observation with the message as input and the verdict as output.
// From there: "Add to dataset" -> stay-on-topic-live, with expected output on_topic or off_topic.
// The span goes wherever eve exports traces (agent/instrumentation/langfuse.ts); with no
// destination configured it is a no-op.
// Evals lesson: a trace becomes a test case only when a person says what should have happened.
import type { TopicVerdict } from "./check.js";

export async function traceVerdict(message: string, verdict: TopicVerdict, ids: { sessionId: string; turnId: string }) {
  try {
    const { trace } = await import("@opentelemetry/api");
    const span = trace.getTracer("naming-agent").startSpan("stay-on-topic");
    span.setAttributes({
      "langfuse.observation.type": "span",
      "langfuse.observation.input": JSON.stringify({ message }),
      "langfuse.observation.output": JSON.stringify({ answer: verdict.answer, action: verdict.wouldDo, confidence: verdict.confidence }),
      "langfuse.observation.metadata.provider": verdict.provider,
      "langfuse.observation.metadata.model": verdict.model,
      "langfuse.observation.metadata.ms": verdict.ms,
      "langfuse.observation.metadata.shadow": verdict.shadow,
      "langfuse.observation.metadata.sessionId": ids.sessionId,
      "langfuse.observation.metadata.turnId": ids.turnId,
    });
    span.end();
  } catch {
    // Tracing must never break a founder's turn.
  }
}
