// STEP 15: a richer Braintrust reporter. eve's built-in braintrustReporter logs one flat row
// per eval (scores + a few counts), so Braintrust's experiment view shows no LLM calls,
// tool calls, tokens or cost. But eve hands every reporter the full session event stream.
// This reporter replays that stream as spans INSIDE each experiment row:
//   eval row (task)  → brief in, answer out, the eve scores
//     ├─ model call (llm)  → model, tokens in/out/cached, start/end time
//     └─ tool call (tool)  → tool name, input, output
// Braintrust counts the llm/tool spans and prices the tokens, so the experiment table gets
// LLM calls, tool calls, tokens, cost and duration columns, comparable run to run.
// Evals lesson: put cost and behaviour next to the score. A better score that costs 3x
// or takes 5 tool calls is a different trade-off.
import type { EvalReporter } from "eve/evals/reporters";

type SessionEvent = {
  type: string;
  data?: any;
  meta?: { at?: string };
};

// eve says "anthropic/claude-opus-5.5"; Braintrust's price list says "claude-opus-5-5".
const braintrustModelName = (id: string) => id.split("/").pop()!.replace(/\./g, "-");
const seconds = (iso?: string) => (iso ? Date.parse(iso) / 1000 : undefined);

export function richBraintrustReporter(options: { projectName: string }): EvalReporter {
  let bt: typeof import("braintrust") | undefined;
  let experiment: any;

  return {
    async onRunStart(evaluations, target) {
      bt = await import("braintrust");
      experiment = bt.init({
        project: options.projectName,
        setCurrent: false,
        metadata: { eveTargetKind: target.kind, eveTargetUrl: target.url, eveEvalIds: evaluations.map((e) => e.id) },
        tags: ["eve", `target:${target.kind}`],
      });
    },

    onEvalComplete(result) {
      if (!experiment) return;
      const events: SessionEvent[] = (result.result.sessions ?? []).flatMap((s: any) => s.events ?? []);

      // The brief is the text the agent received.
      const brief = events
        .filter((e) => e.type === "delivery.consumed")
        .flatMap((e) => (e.data?.parts ?? []).filter((p: any) => p.kind === "text").map((p: any) => p.text))
        .join("\n");

      // Scores: same names as eve's reporter (gates get a "gate:" prefix).
      const scores: Record<string, number> = {};
      for (const a of result.assertions) {
        if (a.errored || typeof a.score !== "number") continue;
        const name = (a.severity === "gate" ? "gate:" : "") + (a.key ?? a.name);
        scores[name] = Math.min(scores[name] ?? 1, a.score);
      }

      const root = experiment.startSpan({ name: result.id, type: "task", startTime: seconds(result.startedAt) });
      // (No custom `id` here: Braintrust would file it as a separate row from the span.)
      // STEP 24: evals that never send a turn (like stay-on-topic) have no brief in the stream.
      // They put their input and output in a score's metadata as evalInput / evalOutput instead.
      const fromScores = (k: "evalInput" | "evalOutput") =>
        result.assertions.map((a: any) => a.metadata?.[k]).find((x: unknown) => x !== undefined);
      root.log({
        input: brief ? { brief } : { brief: fromScores("evalInput") ?? "" },
        output: result.result.reply || fromScores("evalOutput") || "",
        error: result.error,
        scores,
        metadata: {
          eveId: result.attempt ? `${result.id}#${result.attempt}` : result.id,
          eveVerdict: result.verdict,
          eveSessionId: result.result.sessionId,
          eveModels: result.result.derived?.models,
          eveTraceIds: [...new Set((result.result.traceContexts ?? []).map((t: any) => t.traceId))],
          eveFailedAssertions: result.assertions.filter((a) => a.passed === false).map((a) => ({ name: a.key ?? a.name, message: a.message })),
        },
      });

      // Model calls: model.started → model.settled, tokens from usage.recorded (same runId).
      const openModel = new Map<string, { start?: number; model: string }>();
      const usageByRun = new Map<string, any>();
      for (const e of events) if (e.type === "usage.recorded" && e.data?.kind === "model") usageByRun.set(e.data.owner?.runId, e.data.usage);
      // Tool calls: call.requested → call.settled.
      const openCall = new Map<string, { start?: number; name: string; kind: string; input: unknown }>();

      for (const e of events) {
        const at = seconds(e.meta?.at);
        if (e.type === "model.started") {
          openModel.set(`${e.data.runId}:${e.data.attempt}`, { start: at, model: e.data.modelId });
        } else if (e.type === "model.settled") {
          const key = [...openModel.keys()].reverse().find((k) => k.startsWith(`${e.data.runId}:`));
          const m = key ? openModel.get(key) : undefined;
          if (!m) continue;
          openModel.delete(key!);
          const u = usageByRun.get(e.data.runId) ?? {};
          const prompt = u.inputTokens ?? 0;
          const completion = u.outputTokens ?? 0;
          const span = root.startSpan({ name: "model call", type: "llm", startTime: m.start });
          span.log({
            metadata: { model: braintrustModelName(m.model), eveModelId: m.model, finishReason: e.data.finishReason, outcome: e.data.outcome },
            metrics: {
              prompt_tokens: prompt,
              completion_tokens: completion,
              tokens: prompt + completion,
              prompt_cached_tokens: u.cacheReadTokens ?? 0,
              prompt_cache_creation_tokens: u.cacheWriteTokens ?? 0,
            },
          });
          span.end({ endTime: at });
        } else if (e.type === "call.requested") {
          openCall.set(e.data.callId, { start: at, name: e.data.capability?.name ?? "call", kind: e.data.capability?.kind ?? "tool", input: e.data.input });
        } else if (e.type === "call.settled") {
          const c = openCall.get(e.data.callId);
          if (!c) continue;
          openCall.delete(e.data.callId);
          const span = root.startSpan({ name: c.name, type: c.kind === "tool" ? "tool" : "function", startTime: c.start });
          span.log({ input: c.input, output: e.data.output, error: e.data.error?.message, metadata: { outcome: e.data.outcome, kind: c.kind } });
          span.end({ endTime: at });
        }
      }
      root.end({ endTime: seconds(result.completedAt) });
    },

    async onRunComplete() {
      if (!experiment) return;
      try {
        await bt?.flush();
        const summary = await experiment.summarize();
        if (summary?.experimentUrl) console.log(`Braintrust experiment: ${summary.experimentUrl}\n`);
      } finally {
        await experiment.close?.();
        experiment = undefined;
      }
    },
  };
}
