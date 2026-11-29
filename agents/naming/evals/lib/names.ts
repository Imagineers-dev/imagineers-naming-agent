// Helper, not an eval (the file name doesn't end in .eval.ts, so eve skips it).
// Pull the product names out of the agent's free-text answer.
// v0 answers look like "1. **SipSignal**: ...". If the format changes, this breaks,
// which is itself a finding (we'll fix it with structured output later).
export function extractNames(output: string): string[] {
  const names: string[] = [];
  for (const line of String(output).split("\n")) {
    const m = line.match(/^\s*(?:\d+[.)]|[-*])\s*\*\*(.+?)\*\*/);
    if (m) names.push(m[1].trim());
  }
  return names;
}

// Code grader: every name is ONE word with no spaces, hyphens or symbols.
// Joined words like "Snapchat" pass here; whether a join flows is the judge's call.
export const ONE_WORD = /^[A-Za-z]+$/;
