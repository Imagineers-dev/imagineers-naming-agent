// STEP 18: every verdict is logged twice: one JSON line on the console (eve dev's output, or the
// Vercel logs), and one line in .eve/guardrails/verdicts.jsonl on your machine (git-ignored).
// The test bench page reads that file to show the verdict in its "For evals" drawer.
// The message itself is not logged, only its length: a founder's idea stays private.
import type { Verdict } from "./runner.js";

export const VERDICT_LOG = process.env.GUARDRAIL_LOG ?? ".eve/guardrails/verdicts.jsonl";

export async function logVerdict(entry: { sessionId: string; turnId: string; chars: number } & Verdict) {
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
