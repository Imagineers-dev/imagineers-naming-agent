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

// A bold list item is only a name if it looks like one: at most three words, not a heading
// ("**Different setups:**"). And a reply is only a list of names if at least two survive; one
// bold line in an explanation is not a set of options. Anything else is shown as a message.
const looksLikeName = (name: string) => !/[:?.!]$/.test(name) && name.split(/\s+/).length <= 3;

export const readIdeas = (reply: string): ReadonlyArray<NameIdea> => {
  const lines = reply.split("\n");
  const names = extractNames(reply).filter(looksLikeName);
  if (names.length < 2) return [];
  return names.map((name) => {
    const line = lines.find((l) => l.includes(`**${name}**`)) ?? "";
    return { name, why: whyAfter(line, name) };
  });
};

// A reply that isn't names, as plain paragraphs: markdown bold and list markers removed.
export const replyParagraphs = (reply: string): ReadonlyArray<string> =>
  reply
    .split(/\n\s*\n/)
    .map((p) => p.split("\n").map((l) => l.replace(/^\s*(?:\d+[.)]|[-*])\s+/, "").replace(/\*\*/g, "").trim()).filter(Boolean).join(" "))
    .filter(Boolean);
