// eve runs this agent's evals from its own folder (agents/naming) or, with `--agent naming`, from
// the repo root (the npm scripts do that). Data files are found from either place.
import { existsSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["evals", "agents/naming/evals"];

// A path inside agents/naming/evals, relative to where eve was started (what loadYaml expects).
export function evalsPath(rel: string): string {
  const found = ROOTS.map((r) => join(r, rel)).find((p) => existsSync(join(process.cwd(), p)));
  if (!found) throw new Error(`${rel} not found under ${ROOTS.join(" or ")} (from ${process.cwd()})`);
  return found;
}
