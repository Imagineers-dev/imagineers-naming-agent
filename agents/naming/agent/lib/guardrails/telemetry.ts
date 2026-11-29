// STEP 18: every verdict is logged and traced, once per guardrail per turn.
//   log:   one JSON line on the console (eve dev's output, or the Vercel logs), and one line in
//          .eve/guardrails/verdicts.jsonl on your machine (git-ignored), which the test bench reads.
//          The message itself is not logged, only its length: a founder's idea stays private.
//   trace: one OTel span named after the guardrail ("stay-on-topic") inside the turn's trace, with
//          the message as input and the verdict as output. In Langfuse: "Add to dataset" ->
//          stay-on-topic-live, expected output on_topic or off_topic. No-op without a destination.
// Evals lesson: a trace becomes a test case only when a person says what should have happened.
import type { Verdict } from "./runner.js";

export const VERDICT_LOG = process.env.GUARDRAIL_LOG ?? ".eve/guardrails/verdicts.jsonl";

// answeredBy: "fixed-reply" when the redirect went out with no LLM call, "agent" when Claude ran.
export type AnsweredBy = "fixed-reply" | "agent";

export async function logVerdict(entry: { sessionId: string; turnId: string; chars: number; answeredBy: AnsweredBy } & Verdict) {
  const line = JSON.stringify({ at: new Date().toISOString(), kind: "guardrail", ...entry });
  console.info(line);
  try {
    const { appendFile, mkdir } = await import("node:fs/promises");
    const { dirname } = await import("node:path");
    await mkdir(dirname(VERDICT_LOG), { recursive: true });
    await appendFile(VERDICT_LOG, line + "\n");
  } catch {
    // Read-only filesystem (e.g. on Vercel): the console line is the log.
  }
}

export async function traceVerdict(message: string, v: Verdict, ids: { sessionId: string; turnId: string }, answeredBy: AnsweredBy) {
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
      "langfuse.observation.metadata.answeredBy": answeredBy,
      "langfuse.observation.metadata.sessionId": ids.sessionId,
      "langfuse.observation.metadata.turnId": ids.turnId,
    });
    span.end();
  } catch {
    // Tracing must never break a founder's turn.
  }
}
