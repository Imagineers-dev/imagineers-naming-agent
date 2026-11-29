// STEP 19: the guardrail runs before the agent names anything. eve evaluates this dynamic
// instruction before every model call; ctx.memo makes the check run once per turn. When the
// verdict is "redirect" or "ask", the agent is told to reply with that one line and no names.
// (eve hooks can't write a reply, so a dynamic instruction is how the verdict reaches the agent.)
// Evals lesson: the check is measured on its own (evals/stay-on-topic.eval.ts), apart from naming.
import { defineDynamic } from "eve";
import { defineInstructions } from "eve/instructions";
import { checkTopic, FOLLOW_UP_QUESTION, REDIRECT_LINE } from "../lib/stay-on-topic/check.js";
import { logVerdict } from "../lib/stay-on-topic/log.js";
import { traceVerdict } from "../lib/stay-on-topic/trace.js";

export default defineDynamic(async (ctx) => {
  const turn = ctx.turn;
  if (!turn) return null;
  const text = turn.input.flatMap((p) => (p.kind === "text" ? [p.text] : [])).join("\n").trim();
  if (text === "") return null;

  const verdict = await ctx.memo(`stay-on-topic:${turn.id}`, async () => {
    const v = await checkTopic(text);
    const ids = { sessionId: ctx.session.id, turnId: turn.id };
    await logVerdict({ ...ids, chars: text.length, ...v });
    await traceVerdict(text, v, ids);
    return v;
  });

  if (verdict.action === "allow") return null;
  const line = verdict.action === "redirect" ? REDIRECT_LINE : FOLLOW_UP_QUESTION;
  return defineInstructions({
    content: `A check found that the founder's latest message is not (or not clearly) a request to name a product. Do not suggest any names in this reply. Reply with exactly this line and nothing else:\n\n${line}`,
  });
});
