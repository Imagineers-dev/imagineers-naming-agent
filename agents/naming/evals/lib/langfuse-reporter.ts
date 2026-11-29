// STEP 15: log every eval run to Langfuse as a dataset run. eve runs the evals and hands each
// result to this reporter; at the end, the reporter groups them by dataset and records one
// Langfuse dataset run per dataset (stay-on-topic-live, core-live). Each run item links to its
// dataset item (golden or labelled), with the output, the expected output, the scores and
// metadata, so Langfuse's dataset-run view compares runs side by side.
// It uses Langfuse's own experiment runner, replaying results eve already computed (the "task"
// just returns the stored output), so nothing runs twice.
// Run name: <git branch> · <topic provider> · <time>. No Langfuse keys -> the reporter is off.
// Evals lesson: one score means little; the change between two runs is what you act on.
import type { EvalReporter } from "eve/evals/reporters";
import { buildRow, type Row } from "./eval-row.js";

const topicProvider = () => (process.env.STAY_ON_TOPIC_PROVIDER === "openai" ? "openai" : "jev");

export function langfuseReporter(): EvalReporter {
  const rows: Row[] = [];
  let startedAt = new Date().toISOString();

  return {
    onRunStart() {
      startedAt = new Date().toISOString();
      rows.length = 0;
    },

    onEvalComplete(result, context) {
      const events: any[] = (result.result.sessions ?? []).flatMap((s: any) => s.events ?? []);
      const brief = events
        .filter((e) => e.type === "delivery.consumed")
        .flatMap((e) => (e.data?.parts ?? []).filter((p: any) => p.kind === "text").map((p: any) => p.text))
        .join("\n");
      const isTopic = context?.evaluation.tags?.includes("stay-on-topic");
      rows.push(
        buildRow(
          {
            id: result.id,
            attempt: result.attempt,
            verdict: result.verdict,
            reply: result.result.reply,
            sessionId: result.result.sessionId,
            brief,
            models: result.result.derived?.models,
            assertions: result.assertions as any,
            evalTags: context?.evaluation.tags,
            evalMetadata: context?.evaluation.metadata as Record<string, unknown> | undefined,
          },
          isTopic ? { provider: topicProvider() } : {},
        ),
      );
    },

    async onRunComplete() {
      if (rows.length === 0) return;
      const [{ LangfuseClient }, { NodeTracerProvider }, { LangfuseSpanProcessor }, { execSync }] = await Promise.all([
        import("@langfuse/client"),
        import("@opentelemetry/sdk-trace-node"),
        import("@langfuse/otel"),
        import("node:child_process"),
      ]);
      // Langfuse records experiment items as traces, so this process needs a tracer of its own.
      const processor = new LangfuseSpanProcessor({ environment: "evals" });
      const provider = new NodeTracerProvider({ spanProcessors: [processor] });
      provider.register();
      const langfuse = new LangfuseClient();
      const branch = (() => { try { return execSync("git branch --show-current").toString().trim(); } catch { return "local"; } })();

      try {
        for (const dataset of [...new Set(rows.map((r) => r.dataset).filter(Boolean))]) {
          const mine = new Map(rows.filter((r) => r.dataset === dataset).map((r) => [r.itemId, r]));
          const fetched = await langfuse.dataset.get(dataset, { version: startedAt }).catch(() => undefined);
          if (!fetched) {
            console.warn(`[langfuse] dataset ${dataset} not found: run npm run seed:datasets once.`);
            continue;
          }
          const items = fetched.items.filter((i) => mine.has(i.id));
          const missing = [...mine.keys()].filter((id) => !fetched.items.some((i) => i.id === id));
          if (missing.length) console.warn(`[langfuse] ${dataset}: ${missing.length} cases have no dataset item yet (run npm run seed:datasets): ${missing.slice(0, 5).join(", ")}`);

          const byInput = new Map(items.map((i) => [JSON.stringify(i.input), mine.get(i.id)!]));
          const isTopic = dataset.startsWith("stay-on-topic");
          const runName = `${branch} · ${isTopic ? topicProvider() : "agent"} · ${startedAt.slice(0, 16)}`;
          const result = await langfuse.experiment.run({
            name: isTopic ? "stay-on-topic" : "core",
            runName,
            description: `eve eval run on ${branch}`,
            data: items,
            datasetVersion: startedAt,
            metadata: { branch, provider: isTopic ? topicProvider() : undefined, startedAt },
            // The task receives the dataset item; evaluators only see its input, so key by that.
            task: async (item: any) => mine.get(item.id)!.output,
            evaluators: [
              async ({ input }: any) => {
                const row = byInput.get(JSON.stringify(input));
                return row ? row.scores.map((s) => ({ ...s, metadata: row.metadata })) : [];
              },
            ],
          } as any);
          console.log(`Langfuse dataset run "${runName}" on ${dataset}: ${items.length} items${(result as any).datasetRunUrl ? ` → ${(result as any).datasetRunUrl}` : ""}`);
        }
      } finally {
        await langfuse.flush();
        await provider.forceFlush();
        await provider.shutdown();
      }
    },
  };
}
