// What the page sends to the agent. Kept apart from the view so it's easy to see, and to copy
// a brief from here into evals/data/*.yaml: the agent gets exactly this text, nothing else.
// "Any" sends the idea as typed, with no domain line.

export const domainModes = [
  { value: "", label: "Any" },
  { value: "new", label: "Need a domain" },
  { value: "have", label: "Have a domain" },
  { value: "none", label: "No domain" },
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
