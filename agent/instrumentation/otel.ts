// STEP 29: what trace content leaves the agent. eve's default records prompts and replies only in
// development (and for public channels); in production a private chat would reach Langfuse as
// metadata only, and you couldn't turn it into a test case. This throwaway agent records content
// everywhere, so traces can become eval cases. Set TRACE_CONTENT=0 to send metadata only.
// Evals lesson: you can only label what you kept. Decide on purpose what a trace holds.
import { otel } from "eve/instrumentation/otel";

const keep = process.env.TRACE_CONTENT !== "0";

export default otel({
  tracePolicy: () => ({ emit: true, recordInputs: keep, recordOutputs: keep }),
});
