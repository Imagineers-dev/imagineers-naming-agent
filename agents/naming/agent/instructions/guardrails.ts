// STEP 19: every guardrail in guardrails/ runs before the agent names anything.
// eve evaluates this dynamic instruction before every model call; ctx.memo makes each guardrail
// run once per turn. What each answer does comes from the guardrail's config: a "reply" answer
// makes the agent reply with that answer's message and no names; a "pass" answer with a hint
// (stay-on-topic's unclear) adds that hint for this turn; anything else changes nothing. (eve hooks can't write a reply, so an instruction is
// how a verdict reaches the agent.)
// Evals lesson: each guardrail is measured on its own (evals/stay-on-topic.eval.ts), apart from naming.
import { defineDynamic } from "eve";
import { defineInstructions } from "eve/instructions";
import { guardrails } from "../lib/guardrails/registry.js";
import { runGuardrail } from "../lib/guardrails/runner.js";
import { logVerdict, traceVerdict } from "../lib/guardrails/telemetry.js";

export default defineDynamic(async (ctx) => {
  const turn = ctx.turn;
  if (!turn) return null;
  const text = turn.input.flatMap((p) => (p.kind === "text" ? [p.text] : [])).join("\n").trim();
  if (text === "") return null;

  const hints: string[] = [];
  for (const g of guardrails) {
    const verdict = await ctx.memo(`guardrail:${g.name}:${turn.id}`, async () => {
      const v = await runGuardrail(g, text);
      const ids = { sessionId: ctx.session.id, turnId: turn.id };
      await logVerdict({ ...ids, chars: text.length, ...v });
      await traceVerdict(text, v, ids);
      return v;
    });
    // Each answer's outcome comes from the guardrail's config.
    if (verdict.action === "redirect" && verdict.message) {
      return defineInstructions({
        content: `A check (${g.name}) found that the founder's latest message should not get names. Do not suggest any names in this reply. Reply with exactly this line and nothing else:\n\n${verdict.message}`,
      });
    }
    if (verdict.hint) hints.push(verdict.hint);
  }
  return hints.length ? defineInstructions({ content: hints.join("\n\n") }) : null;
});
