// STEP 33: the guardrails run once per turn, and two places read the result:
//   agent.ts                 picks the model: a confident redirect gets the fixed-reply model
//                            (./fixed-reply-model.ts), so no LLM runs; anything else gets Claude
//   instructions/guardrails  adds a "pass" answer's hint (stay-on-topic's unclear) to the turn
// eve keeps a memo per file, so the two can't share one ctx.memo. The in-flight map below makes
// them share one check in the same process: whichever asks first starts it, the other awaits it.
// Each file's ctx.memo then keeps the result for the rest of the turn, so a later model call in
// the turn (after a tool call, say) never checks again.
// Evals lesson: classify once and reuse it. Two checks per message could disagree, and the eval
// would be measuring a different decision from the one the founder got.
import type { DynamicModelContext } from "eve";
import { guardrails } from "./registry.js";
import { runGuardrail, type Verdict } from "./runner.js";
import { logVerdict, traceVerdict } from "./telemetry.js";

export interface TurnCheck {
  readonly redirect?: string; // the reply from the config, when a guardrail confidently says reply
  readonly hints: readonly string[]; // extra guidance for the agent this turn
  readonly verdicts: readonly Verdict[];
}

const NOTHING: TurnCheck = { hints: [], verdicts: [] };
const inFlight = new Map<string, Promise<TurnCheck>>();

// Every guardrail in order. The first redirect wins and the rest don't run.
async function runAll(text: string, ids: { sessionId: string; turnId: string }): Promise<TurnCheck> {
  const hints: string[] = [];
  const verdicts: Verdict[] = [];
  for (const g of guardrails) {
    const v = await runGuardrail(g, text);
    verdicts.push(v);
    const answeredBy = v.action === "redirect" && v.message ? "fixed-reply" : "agent";
    await logVerdict({ ...ids, chars: text.length, answeredBy, ...v });
    await traceVerdict(text, v, ids, answeredBy);
    if (answeredBy === "fixed-reply") return { redirect: v.message!, hints, verdicts };
    if (v.hint) hints.push(v.hint);
  }
  return { hints, verdicts };
}

export async function turnCheck(ctx: DynamicModelContext): Promise<TurnCheck> {
  const turn = ctx.turn;
  if (!turn) return NOTHING;
  const text = turn.input.flatMap((p) => (p.kind === "text" ? [p.text] : [])).join("\n").trim();
  if (text === "") return NOTHING;

  return ctx.memo(["guardrails", turn.id], async () => {
    const key = `${ctx.session.id}:${turn.id}`;
    let check = inFlight.get(key);
    if (!check) {
      check = runAll(text, { sessionId: ctx.session.id, turnId: turn.id });
      inFlight.set(key, check);
      // Both readers ask within the same model call; after that each has its own memo.
      setTimeout(() => inFlight.delete(key), 60_000).unref?.();
    }
    return check;
  });
}
