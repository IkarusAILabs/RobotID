#!/usr/bin/env node
// Fails when a production dependency has a licence outside the allow-list (#DL105:
// permissive licences only; copyleft in what ships to users needs approval first).
// Input: the JSON from `pnpm licenses list --prod --json` (an object keyed by licence).
import { readFileSync } from "node:fs";

const ALLOWED = new Set([
  "MIT", "MIT-0", "ISC", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "CC0-1.0",
  "CC-BY-4.0", "Unlicense", "BlueOak-1.0.0", "Python-2.0", "Zlib", "WTFPL",
]);
// Reviewed exceptions: package name prefix -> reason.
const EXCEPTIONS = {
  "@img/sharp-libvips-":
    "LGPL-3.0 native image library used by Next.js image optimisation on the server only; dynamically linked, unmodified, never sent to browsers (reviewed 2026-12-12).",
};
const excepted = (name) => Object.keys(EXCEPTIONS).some((prefix) => name.startsWith(prefix));

function allowed(expression) {
  const e = String(expression).replace(/[()]/g, " ").trim();
  if (/\bOR\b/.test(e)) return e.split(/\s+OR\s+/).some((x) => allowed(x));
  return e.split(/\s+AND\s+/).every((x) => ALLOWED.has(x.trim()));
}

const report = JSON.parse(readFileSync(process.argv[2] ?? 0, "utf8"));
const bad = [];
let count = 0;
for (const [licence, packages] of Object.entries(report)) {
  for (const p of packages) {
    count += 1;
    if (!allowed(licence) && !excepted(p.name)) bad.push(`${p.name}@${(p.versions ?? []).join(",")}: ${licence}`);
  }
}
if (bad.length) {
  console.error(`Licences outside the allow-list (${bad.length}):\n  ${bad.join("\n  ")}`);
  console.error("Replace the package, or add a reviewed exception in tools/licence-check.mjs.");
  process.exit(1);
}
console.log(`Licence check passed: ${count} production packages, all on the allow-list.`);
