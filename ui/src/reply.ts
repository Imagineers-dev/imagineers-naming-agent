// Turns the agent's free-text reply into cards. Names come from the evals' own parser, so the
// page shows exactly what the graders see. The one-line "why" is whatever follows the bold name
// on the same line (e.g. "1. **SipSignal**: a bottle that..."), when the agent writes one.
import { extractNames } from "../../agents/naming/evals/lib/names.ts";

export interface NameIdea {
  readonly name: string;
  readonly why: string;
}

const whyAfter = (line: string, name: string): string =>
  line
    .slice(line.indexOf(`**${name}**`) + name.length + 4)
    .replace(/^[\s:–—-]+/, "")
    .replace(/\*\*/g, "")
    .trim();

export const readIdeas = (reply: string): ReadonlyArray<NameIdea> => {
  const lines = reply.split("\n");
  return extractNames(reply).map((name) => {
    const line = lines.find((l) => l.includes(`**${name}**`)) ?? "";
    return { name, why: whyAfter(line, name) };
  });
};
