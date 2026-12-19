#!/usr/bin/env node
// Release gates (PRD-06 naming gate, PRD-11 go/no-go): release/gates.json lists what must be
// true before each release stage. Gates are closed by pull request, with evidence.
//
//   node tools/release-gate.mjs --check                  validate the file (CI, every PR)
//   node tools/release-gate.mjs --stage closed_beta      fail unless every gate of the stage is closed
//   node tools/release-gate.mjs --stage public_release   ... and the product name is cleared
//   add --summary to print a Markdown table (release notes, job summary)
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import console from "node:console";

const ROOT = resolve(import.meta.dirname, "..");
const GATES_FILE = join(ROOT, "release/gates.json");
const BRAND_FILE = join(ROOT, "packages/ui/src/tokens/brand.ts");
const ID = /^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Problems with the gates file, as sentences; empty when it is valid. `pathExists` checks
 * repository-path evidence; `today` (YYYY-MM-DD) rejects closing dates in the future.
 */
export function validateGates(
  doc,
  { pathExists = () => true, today = new Date().toISOString().slice(0, 10) } = {},
) {
  const problems = [];
  if (!doc || typeof doc !== "object") return ["The file is not a JSON object."];
  const stages = doc.stages && typeof doc.stages === "object" ? Object.keys(doc.stages) : [];
  if (stages.length === 0) problems.push("No stages are defined.");
  if (!Array.isArray(doc.gates) || doc.gates.length === 0)
    return [...problems, "No gates are defined."];
  const seen = new Set();
  for (const [i, g] of doc.gates.entries()) {
    const at = `Gate ${typeof g?.id === "string" ? g.id : `#${i + 1}`}`;
    if (!g || typeof g !== "object") {
      problems.push(`${at}: not an object.`);
      continue;
    }
    if (typeof g.id !== "string" || !ID.test(g.id))
      problems.push(`${at}: the id must look like EXT-07.`);
    else if (seen.has(g.id)) problems.push(`${at}: the id is used twice.`);
    else seen.add(g.id);
    if (typeof g.title !== "string" || g.title.trim().length < 10)
      problems.push(`${at}: give a title.`);
    if (typeof g.owner !== "string" || !g.owner.trim())
      problems.push(`${at}: name the owner (a role).`);
    if (
      !Array.isArray(g.stages) ||
      g.stages.length === 0 ||
      g.stages.some((s) => !stages.includes(s))
    ) {
      problems.push(`${at}: stages must be one or more of ${stages.join(", ")}.`);
    }
    if (g.status === "open") {
      if (g.closed_on !== undefined || g.evidence !== undefined)
        problems.push(`${at}: an open gate has no closing date or evidence.`);
    } else if (g.status === "closed") {
      if (typeof g.closed_on !== "string" || !DAY.test(g.closed_on))
        problems.push(`${at}: a closed gate needs closed_on (YYYY-MM-DD).`);
      else if (g.closed_on > today) problems.push(`${at}: closed_on is in the future.`);
      if (typeof g.evidence !== "string" || !g.evidence.trim())
        problems.push(`${at}: a closed gate needs evidence.`);
      else if (!/^https:\/\//.test(g.evidence) && !pathExists(g.evidence)) {
        problems.push(
          `${at}: the evidence ${g.evidence} is neither an https link nor a file in the repository.`,
        );
      }
    } else {
      problems.push(`${at}: status must be open or closed.`);
    }
  }
  return problems;
}

/** Gates of a stage that are still open. */
export function openGatesFor(doc, stage) {
  return doc.gates.filter((g) => g.stages.includes(stage) && g.status !== "closed");
}

/** The default product name's status from brand.ts (the naming gate for public release). */
export function brandNameStatus(source) {
  const m = /DEFAULT_PRODUCT_NAME_STATUS:\s*ProductNameStatus\s*=\s*"([a-z-]+)"/.exec(source);
  return m ? m[1] : null;
}

/** Markdown table of a stage's gates. */
export function summary(doc, stage) {
  const rows = doc.gates
    .filter((g) => g.stages.includes(stage))
    .map(
      (g) =>
        `| ${g.id} | ${g.title} | ${g.owner} | ${g.status === "closed" ? `closed ${g.closed_on}` : "**open**"} |`,
    );
  return [
    `### Release gates: ${stage}`,
    "",
    "| Gate | What | Owner | Status |",
    "|---|---|---|---|",
    ...rows,
  ].join("\n");
}

function main() {
  const args = process.argv.slice(2);
  const doc = JSON.parse(readFileSync(GATES_FILE, "utf8"));
  const problems = validateGates(doc, { pathExists: (p) => existsSync(join(ROOT, p)) });
  if (problems.length > 0) {
    for (const p of problems) console.error(`release/gates.json: ${p}`);
    process.exit(1);
  }
  const stageAt = args.indexOf("--stage");
  if (stageAt === -1) {
    const open = doc.gates.filter((g) => g.status !== "closed").length;
    console.log(`release/gates.json is valid: ${doc.gates.length} gates, ${open} open.`);
    return;
  }
  const stage = args[stageAt + 1];
  if (!stage || !(stage in doc.stages)) {
    console.error(`Name a stage: ${Object.keys(doc.stages).join(", ")}.`);
    process.exit(2);
  }
  if (args.includes("--summary")) console.log(summary(doc, stage));
  const failures = openGatesFor(doc, stage).map(
    (g) => `${g.id} is open: ${g.title} (owner: ${g.owner}).`,
  );
  if (stage === "public_release") {
    const status = brandNameStatus(readFileSync(BRAND_FILE, "utf8"));
    if (status !== "cleared") {
      failures.push(
        `Naming gate (PRD-06): the product name is "${status ?? "unknown"}", not "cleared", in packages/ui/src/tokens/brand.ts.`,
      );
    }
  }
  if (failures.length > 0) {
    console.error(`No-go for ${stage}:`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`Go for ${stage}: every gate is closed.`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) main();
