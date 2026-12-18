#!/usr/bin/env node
import console from "node:console";
import process from "node:process";
// Usage: node tools/asset-pipeline/src/cli.mjs <assets-root>
import { checkAll } from "./index.mjs";

const root = process.argv[2] ?? "assets";
const results = checkAll(root);
if (results.length === 0) {
  console.log(`No assets under ${root}. Nothing to check.`);
  process.exit(0);
}
let failed = 0;
for (const r of results) {
  const figures = r.report
    ? ` (${r.report.triangles} tris, ${r.report.drawCalls} draws, ${r.report.fileBytes} B)`
    : "";
  if (r.failures.length === 0) console.log(`pass  ${r.slug}${figures}`);
  else {
    failed += 1;
    console.log(`FAIL  ${r.slug}${figures}`);
    for (const f of r.failures) console.log(`      - ${f}`);
  }
}
console.log(`${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
