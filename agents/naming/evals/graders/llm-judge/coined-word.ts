// STEP 6: LLM judge `coined_word`. The judge holds no criteria of its own: it loads the rubric
// evals/rubrics/coined-word.md by name and asks the judge model to score the reply
// against it. Judge scores are soft by default; atLeast(0.5) sets the pass bar.
//
// STEP 16: the test-suite layout and its naming convention.
//   evals/core.eval.ts         wires each brief to the graders (ids core/0000…)
//   evals/data/                the briefs (test cases)
//   evals/graders/code/        deterministic checks, named after their check
//   evals/graders/llm-judge/   model-graded checks, named after their rubric
//   evals/rubrics/             one quality per file, a kebab-case noun (coined-word.md)
//   score names = file names in snake_case: names_found, one_word, coined_word
// Evals lesson: rubrics are data, not code. Any judge can load one by name, and you can
// edit the criteria (and diff them in git) without touching the grader.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { evalsPath } from "../../lib/paths.js";
import type { EveEvalContext } from "eve/evals";

// Rubrics live in agents/naming/evals/rubrics (found from wherever eve was started).
export function loadRubric(name: string): string {
  return readFileSync(join(process.cwd(), evalsPath(`rubrics/${name}.md`)), "utf8").trim();
}

const RUBRIC = loadRubric("coined-word");

export function coinedWord(t: EveEvalContext, reply: string) {
  t.judge(RUBRIC, { on: reply }).label("coined_word").atLeast(0.5);
}
