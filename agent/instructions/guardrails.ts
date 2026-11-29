// STEP 19: every guardrail in agent/lib/guardrails/config runs before the agent names anything.
// eve evaluates this dynamic instruction before every model call; ctx.memo makes each guardrail
// run once per turn. Only a "redirect" changes anything: the agent is told to reply with that
// guardrail's configured line and no names. (eve hooks can't write a reply, so an instruction is
// how a verdict reaches the agent.)
// Evals lesson: each guardrail is measured on its own (evals/stay-on-topic.eval.ts), apart from naming.
import { defineDynamic } from "eve";
import { defineInstructions } from "eve/instructions";
import { guardrails } from "../lib/guardrails/registry.js";
import { runGuardrail } from "../lib/guardrails/runner.js";
import { logVerdict } from "../lib/guardrails/log.js";
import { traceVerdict } from "../lib/guardrails/trace.js";

export default defineDynamic(async (ctx) => {
  const turn = ctx.turn;
  if (!turn) return null;
  const text = turn.input.flatMap((p) => (p.kind === "text" ? [p.text] : [])).join("\n").trim();
  if (text === "") return null;

  for (const g of guardrails) {
    const verdict = await ctx.memo(`guardrail:${g.name}:${turn.id}`, async () => {
      const v = await runGuardrail(g, text);
      const ids = { sessionId: ctx.session.id, turnId: turn.id };
      await logVerdict({ ...ids, chars: text.length, ...v });
      await traceVerdict(text, v, ids);
      return v;
    });
    if (verdict.action === "redirect") {
      return defineInstructions({
        content: `A check (${g.name}) found that the founder's latest message should not get names. Do not suggest any names in this reply. Reply with exactly this line and nothing else:\n\n${g.reply}`,
      });
    }
  }
  return null;
});
