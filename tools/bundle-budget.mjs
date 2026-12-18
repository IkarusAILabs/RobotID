#!/usr/bin/env node
// PERF-01: JavaScript budget per pre-rendered route (architecture_overview.md §11.1).
//
// 1. Initial JS (gzip) of every pre-rendered page must stay under BUDGET_KB, the 170 KB in the
//    proposal. Pages measured about 137-149 KB on 2026-12-19 (the first version of this check
//    also counted noModule polyfills and reported 175-187 KB).
// 2. 3D code ships 0 KB until the reader asks for 3D: no initial script may contain three.js.
// 3. Server-only libraries stay on the server: zod validates data on the server; when a client
//    component imported a helper from a zod-parsing module, ~25 KB of zod rode along (2026-12-19).
//
// Run after `pnpm build:web`:  node tools/bundle-budget.mjs   (--report prints every route)
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import process from "node:process";
import console from "node:console";

export const BUDGET_KB = 170;
const THREE_MARKERS = ["WebGLRenderer", "THREE.WebGLRenderer"];
const SERVER_ONLY = [{ name: "zod", marker: "ZodError" }];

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

/**
 * Script URLs a modern browser loads at start: <script src> and <link> preloads of .js.
 * `noModule` scripts (Next's legacy polyfills) are skipped: browsers with ES modules never
 * download them, and counting them overstated every page by about 38 KB.
 */
export function initialScripts(html) {
  const out = new Set();
  for (const m of html.matchAll(/<(script|link)\b[^>]*>/gi)) {
    const tag = m[0];
    if (/\bnomodule\b/i.test(tag)) continue;
    const url = tag.match(/(?:src|href)="(\/_next\/static\/[^"?#]+\.js)/);
    if (url) out.add(url[1]);
  }
  return [...out];
}

export function measure(html, readChunk) {
  let bytes = 0;
  let has3d = false;
  const serverOnly = new Set();
  for (const src of initialScripts(html)) {
    const body = readChunk(src);
    if (body === null) continue;
    bytes += gzipSync(body, { level: 9 }).length;
    if (THREE_MARKERS.some((m) => body.includes(m))) has3d = true;
    for (const lib of SERVER_ONLY) if (body.includes(lib.marker)) serverOnly.add(lib.name);
  }
  return { kb: bytes / 1024, has3d, serverOnly: [...serverOnly] };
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
    for (const lib of r.serverOnly)
      problems.push(`${r.route}: ${lib} is in the initial JS; import client helpers from a module that does not use it`);
  }
  if (process.argv.includes("--report")) for (const r of rows) console.log(`${r.kb.toFixed(1).padStart(7)} KB  ${r.route}`);
  const top = rows[0];
  console.log(
    `${rows.length} routes; largest ${top?.route} ${top?.kb.toFixed(1)} KB (budget ${BUDGET_KB} KB); 3D in initial JS: ${rows.some((r) => r.has3d) ? "yes" : "none"}.`,
  );
  if (problems.length) {
    console.error("Budget exceeded:\n" + problems.map((p) => `  - ${p}`).join("\n"));
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) main();
