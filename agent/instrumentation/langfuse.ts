// STEP 14: trace every naming-agent session to Langfuse over OpenTelemetry. eve emits OTel spans
// for each turn, model call and tool call; LangfuseSpanProcessor sends them to Langfuse Cloud.
// Keys come from .env: LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY, LANGFUSE_BASE_URL.
// No keys (a teammate's laptop, a fresh clone) -> this destination switches off.
// Only this agent is traced here; nothing from Claude Code goes to Langfuse.
// Evals lesson: scores tell you WHAT happened; traces tell you WHY, and they're where new test
// cases come from (see the Galley how-to "How to turn a trace into an eval case").
import { disableInstrumentation } from "eve/instrumentation";
import { otelIntegration } from "eve/instrumentation/otel";
import { LangfuseSpanProcessor } from "@langfuse/otel";

const configured = Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);

export default configured
  ? otelIntegration({
      spanProcessors: [
        new LangfuseSpanProcessor({
          publicKey: process.env.LANGFUSE_PUBLIC_KEY,
          secretKey: process.env.LANGFUSE_SECRET_KEY,
          baseUrl: process.env.LANGFUSE_BASE_URL ?? "https://cloud.langfuse.com",
          environment: process.env.VERCEL_ENV ?? "development",
        }),
      ],
    })
  : disableInstrumentation();
