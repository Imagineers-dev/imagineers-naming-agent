// STEP 8: see an eval run in the browser.
// eve 1.5 has no local results page: it prints a summary and writes files under
// .eve/evals/<start time>/. This script turns one run into a single HTML page.
// Run it with:  npm run view            (newest run)
//          or:  npm run view -- <folder> (a specific run)
// Evals lesson: a score is only useful if you can read the answers behind it.
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";

// STEP 9: find the run. Folders are named by start time, so sorting by name
// puts the newest last. Only folders with a results.jsonl count as finished runs.
const EVALS_DIR = "agents/naming/.eve/evals"; // eve writes runs under the agent's own folder
function findRun(arg) {
  if (arg) return resolve(arg);
  const runs = existsSync(EVALS_DIR)
    ? readdirSync(EVALS_DIR)
        .filter((d) => existsSync(join(EVALS_DIR, d, "results.jsonl")))
        .sort()
    : [];
  if (runs.length === 0) {
    console.error(`No eval runs found under ${EVALS_DIR}/. Run: npx eve eval core`);
    process.exit(1);
  }
  return resolve(EVALS_DIR, runs.at(-1));
}

const runDir = findRun(process.argv[2]);
const resultsPath = join(runDir, "results.jsonl");
if (!existsSync(resultsPath)) {
  console.error(`No results.jsonl in ${runDir}. Run: npx eve eval core`);
  process.exit(1);
}

// One JSON object per line: one per eval attempt.
const results = readFileSync(resultsPath, "utf8")
  .split("\n")
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line));
const summaryPath = join(runDir, "summary.json");
const summary = existsSync(summaryPath) ? JSON.parse(readFileSync(summaryPath, "utf8")) : {};

// STEP 10: put the brief back next to each answer. The results only carry ids
// (core/0000, core/0001, ...): the number is the case's index in core.yaml.
let cases = [];
try {
  const { loadYaml } = await import("eve/evals/loaders");
  const doc = await loadYaml("agents/naming/evals/data/core.yaml");
  cases = Array.isArray(doc.cases) ? doc.cases : [];
} catch {
  // No dataset? The page still works, just without names and briefs.
}
function caseFor(id) {
  const m = /^core\/(\d+)$/.exec(id ?? "");
  return m ? cases[Number(m[1])] : undefined;
}

// Assertion columns: key if present, else name, in first-seen order.
const colOf = (a) => a.key ?? a.name;
const columns = [];
for (const r of results)
  for (const a of r.assertions ?? []) if (!columns.includes(colOf(a))) columns.push(colOf(a));

// Some soft scores come without `passed` or `threshold`: then a full score (1) counts as a pass.
const passedOf = (a) => a.passed ?? (typeof a.score === "number" && a.score >= (a.threshold ?? 1));
function cellClass(a) {
  if (a.errored) return "errored";
  if (passedOf(a)) return "pass";
  return a.severity === "gate" ? "fail" : "soft";
}
function cellText(a) {
  if (typeof a.score === "number") return a.score.toFixed(2);
  return passedOf(a) ? "pass" : "fail";
}

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// STEP 11: per-assertion averages. The mean score per column is the headline
// number you compare between runs; the rows above it are why it moved.
const averages = columns.map((col) => {
  const scores = results
    .flatMap((r) => r.assertions ?? [])
    .filter((a) => colOf(a) === col && typeof a.score === "number")
    .map((a) => a.score);
  return scores.length ? scores.reduce((s, x) => s + x, 0) / scores.length : undefined;
});

const rows = results
  .map((r) => {
    const c = caseFor(r.id);
    const byCol = new Map((r.assertions ?? []).map((a) => [colOf(a), a]));
    const cells = columns
      .map((col) => {
        const a = byCol.get(col);
        if (!a) return `<td class="none">–</td>`;
        return `<td class="${cellClass(a)}" title="${esc(a.message ?? (passedOf(a) ? "passed" : "failed"))}">${esc(cellText(a))}</td>`;
      })
      .join("");
    const failed = (r.assertions ?? []).filter((a) => !passedOf(a) || a.errored);
    const failedList = failed.length
      ? `<h4>Failed checks</h4><ul>${failed.map((a) => `<li><b>${esc(colOf(a))}</b>: ${esc(a.message ?? "no message")}</li>`).join("")}</ul>`
      : "";
    const answer = r.error
      ? `<h4>Error</h4><pre>${esc(typeof r.error === "string" ? r.error : JSON.stringify(r.error, null, 2))}</pre>`
      : `<h4>Answer</h4><pre>${esc(r.reply ?? "(no reply)")}</pre>`;
    const attempt = r.attempt != null ? ` · attempt ${esc(r.attempt)}` : "";
    return `<tr>
  <td><div>${esc(c?.name ?? r.id)}</div><div class="id">${esc(r.id)}${attempt}</div></td>
  <td>${esc(r.verdict)}</td>${cells}
</tr>
<tr class="detail"><td colspan="${columns.length + 2}"><details><summary>Brief and answer</summary>
  <h4>Brief</h4><pre>${esc(c?.brief ?? "(brief not found)")}</pre>${answer}${failedList}
</details></td></tr>`;
  })
  .join("\n");

const counts = ["passed", "failed", "scored", "errored"].map((k) => `${k} ${esc(summary[k] ?? "?")}`).join(" · ");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Eval run</title>
<style>
  :root { --bg:#fff; --fg:#1a1a1a; --muted:#777; --line:#ddd; --pass:#d7f5dd; --fail:#fbd5d5; --soft:#fdf1c4; --err:#e7d9fb; --pre:#f5f5f5; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#161616; --fg:#eaeaea; --muted:#999; --line:#333; --pass:#1e4d2b; --fail:#5c1f1f; --soft:#5a4a12; --err:#3f2a63; --pre:#222; }
  }
  body { font-family: system-ui, sans-serif; background: var(--bg); color: var(--fg); padding: 16px; margin: 0; }
  .meta, .legend, .id { color: var(--muted); }
  .id { font-size: 12px; }
  .wrap { overflow-x: auto; }
  table { border-collapse: collapse; min-width: 100%; }
  th, td { border: 1px solid var(--line); padding: 6px 10px; text-align: left; vertical-align: top; }
  td.pass { background: var(--pass); } td.fail { background: var(--fail); }
  td.soft { background: var(--soft); } td.errored { background: var(--err); }
  td[title] { cursor: help; }
  pre { background: var(--pre); padding: 10px; white-space: pre-wrap; margin: 4px 0; }
  tfoot td { font-weight: bold; }
  h4 { margin: 10px 0 4px; }
</style></head>
<body>
<h1>Eval run</h1>
<p class="meta">${esc(runDir)} · started ${esc(summary.startedAt ?? "?")} · ${counts}</p>
<p class="legend">Green = passed. Red = a gate failed. Yellow = a soft score under its bar. Hover a cell for the reason.</p>
<div class="wrap"><table>
<thead><tr><th>Case</th><th>Verdict</th>${columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead>
<tbody>
${rows}
</tbody>
<tfoot><tr><td>Average</td><td></td>${averages.map((v) => `<td>${v === undefined ? "–" : v.toFixed(2)}</td>`).join("")}</tr></tfoot>
</table></div>
</body></html>
`;

// STEP 12: open it. The page is written next to the run's files, so each run keeps its own report.
const out = join(runDir, "report.html");
writeFileSync(out, html);
console.log(`Wrote ${out}`);
const opener = process.platform === "darwin" ? "open" : process.platform === "linux" ? "xdg-open" : null;
if (opener) spawn(opener, [out], { stdio: "ignore", detached: true }).unref();
