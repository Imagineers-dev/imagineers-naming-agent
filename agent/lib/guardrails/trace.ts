// STEP 21: each verdict as its own OTel span, named after the guardrail ("stay-on-topic"), inside
// the turn's trace. Langfuse shows it as an observation with the message as input and the verdict
// as output. From there: "Add to dataset" -> stay-on-topic-live, expected output on_topic or
// off_topic. With no trace destination configured, this is a no-op.
// Evals lesson: a trace becomes a test case only when a person says what should have happened.
import type { Verdict } from "./runner.js";

export async function traceVerdict(message: string, v: Verdict, ids: { sessionId: string; turnId: string }) {
  try {
    const { trace } = await import("@opentelemetry/api");
    const span = trace.getTracer("naming-agent").startSpan(v.guardrail);
    span.setAttributes({
      "langfuse.observation.type": "guardrail",
      "langfuse.observation.input": JSON.stringify({ message }),
      "langfuse.observation.output": JSON.stringify({ answer: v.answer, action: v.wouldDo, confidence: v.confidence }),
      "langfuse.observation.metadata.provider": v.provider,
      "langfuse.observation.metadata.model": v.model,
      "langfuse.observation.metadata.ms": v.ms,
      "langfuse.observation.metadata.shadow": v.shadow,
      "langfuse.observation.metadata.sessionId": ids.sessionId,
      "langfuse.observation.metadata.turnId": ids.turnId,
    });
    span.end();
  } catch {
    // Tracing must never break a founder's turn.
  }
}
