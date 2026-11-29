// What the page sends to the agent. Kept apart from the view so it's easy to see, and to copy
// a brief from here into evals/data/*.yaml: the agent gets exactly this text, nothing else.

export const domainModes = [
  { value: "", label: "Not set (send the idea as typed)" },
  { value: "new", label: "I need a new domain" },
  { value: "have", label: "I already have a domain" },
  { value: "none", label: "No domain needed (internal tool, no website)" },
] as const;

const domainLines: Record<string, string> = {
  new: "Domain mode: I need a new domain.",
  have: "Domain mode: I already have a domain.",
  none: "Domain mode: I don't need a domain (internal tool or no website).",
};

export const buildBrief = (idea: string, domainMode: string): string => {
  const line = domainLines[domainMode];
  return line === undefined ? idea.trim() : `${idea.trim()}\n\n${line}`;
};
