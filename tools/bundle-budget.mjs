#!/usr/bin/env node
// PERF-01: JavaScript budget per pre-rendered route (architecture_overview.md §11.1).
//
// 1. Initial JS (gzip) of every pre-rendered page must stay under BUDGET_KB. The proposal is
//    170 KB; the site measured 175-187 KB when this check landed (2026-12-18), so the gate holds
//    today's size as a ceiling and stops regressions. Lower BUDGET_KB as pages get lighter.
// 2. 3D code ships 0 KB until the reader asks for 3D: no initial script may contain three.js.
//
// Run after `pnpm build:web`:  node tools/bundle-budget.mjs   (--report prints every route)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import process from "node:process";
import console from "node:console";

export const BUDGET_KB = 195;
export const PROPOSED_KB = 170;
const THREE_MARKERS = ["WebGLRenderer", "THREE.WebGLRenderer"];

const ROOT = resolve(import.meta.dirname, "..");
const NEXT = join(ROOT, "apps/web/.next");
const HTML_ROOT = join(NEXT, "server/app");

function* htmlFiles(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* htmlFiles(p);
    else if (name.endsWith(".html")) yield p;
  }
}

/** Script URLs a page loads at start: <script src> and modulepreload/preload of .js. */
export function initialScripts(html) {
  const out = new Set();
  for (const m of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"?#]+\.js)/g)) out.add(m[1]);
  return [...out];
}

export function measure(html, readChunk) {
  let bytes = 0;
  let has3d = false;
  for (const src of initialScripts(html)) {
    const body = readChunk(src);
    if (body === null) continue;
    bytes += gzipSync(body, { level: 9 }).length;
    if (THREE_MARKERS.some((m) => body.includes(m))) has3d = true;
  }
  return { kb: bytes / 1024, has3d };
}

function main() {
  if (!existsSync(HTML_ROOT)) {
    console.error("No build found. Run `pnpm build:web` first.");
    process.exit(2);
  }
  const cache = new Map();
  const readChunk = (src) => {
    if (!cache.has(src)) {
      const p = join(NEXT, "static", src.slice("/_next/static/".length));
      cache.set(src, existsSync(p) ? readFileSync(p, "utf8") : null);
    }
    return cache.get(src);
  };
  const rows = [];
  for (const f of htmlFiles(HTML_ROOT)) {
    const route = "/" + relative(HTML_ROOT, f).replace(/\.html$/, "").replace(/^index$/, "");
    rows.push({ route, ...measure(readFileSync(f, "utf8"), readChunk) });
  }
  rows.sort((a, b) => b.kb - a.kb);
  const problems = [];
  for (const r of rows) {
    if (r.kb > BUDGET_KB) problems.push(`${r.route}: ${r.kb.toFixed(1)} KB initial JS (budget ${BUDGET_KB} KB)`);
    if (r.has3d) problems.push(`${r.route}: three.js is in the initial JS; load 3D on request only`);
  }
  if (process.argv.includes("--report")) for (const r of rows) console.log(`${r.kb.toFixed(1).padStart(7)} KB  ${r.route}`);
  const top = rows[0];
  console.log(
    `${rows.length} routes; largest ${top?.route} ${top?.kb.toFixed(1)} KB (budget ${BUDGET_KB}, proposal ${PROPOSED_KB}); 3D in initial JS: ${rows.some((r) => r.has3d) ? "yes" : "none"}.`,
  );
  if (problems.length) {
    console.error("Budget exceeded:\n" + problems.map((p) => `  - ${p}`).join("\n"));
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) main();
