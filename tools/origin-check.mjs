#!/usr/bin/env node
// SEC-08: fails when the build could contact a third-party origin or ships a known tracker SDK
// (brief 5.1: no advertising or tracking SDKs; architecture_overview.md 9.2: the only third-party
// runtime origin is the Supabase project).
//
// 1. Dependencies: no workspace package.json may list a tracker or advertising SDK.
// 2. Pre-rendered pages: every resource a page loads (script, stylesheet, image, frame, media,
//    preload) must be same-origin, a data: or blob: URI, or on the allow-list below.
//    Ordinary <a href> links are not resource loads and are ignored.
//
// Run after `pnpm build:web`:  node tools/origin-check.mjs
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const HTML_ROOT = join(ROOT, "apps/web/.next/server/app");

// Hosts a page may load resources from, besides itself. Add a reviewed entry with a reason.
const ALLOWED_ORIGINS = new Set(
  [process.env.NEXT_PUBLIC_SUPABASE_URL].filter(Boolean).map((u) => new URL(u).origin),
);

const TRACKER_PACKAGES = [
  /^@?google-analytics/, /^react-ga/, /^@vercel\/analytics/, /^@vercel\/speed-insights/, /^@segment\//,
  /^analytics-node/, /^mixpanel/, /^posthog/, /^@amplitude\//, /^amplitude-js/, /^@sentry\/browser/,
  /^@datadog\/browser/, /^logrocket/, /^@hotjar\//, /^hotjar/, /^fullstory/, /^@fullstory\//,
  /^@microsoft\/clarity/, /^plausible/, /^@heap\//, /^heap-api/, /^react-facebook-pixel/,
  /^@next\/third-parties/, /^react-gtm-module/, /^@googleads\//, /^adsbygoogle/,
];

const problems = [];

function* files(dir, test) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p, test);
    else if (test(name)) yield p;
  }
}

// 1. Dependencies
let manifests = 0;
for (const base of ["", "apps", "packages", "tools"]) {
  const dir = join(ROOT, base);
  const candidates = base === "" ? [join(dir, "package.json")] : [...files(dir, (n) => n === "package.json")];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    manifests += 1;
    const pkg = JSON.parse(readFileSync(file, "utf8"));
    for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
      for (const name of Object.keys(pkg[field] ?? {})) {
        if (TRACKER_PACKAGES.some((re) => re.test(name))) {
          problems.push(`${file.slice(ROOT.length + 1)}: tracker or advertising package "${name}" (${field})`);
        }
      }
    }
  }
}

// 2. Pre-rendered pages
const RESOURCE_TAG = /<(script|img|iframe|source|video|audio|embed|link)\b([^>]*)>/gi;
const ATTR = /\b(src|srcset|href|data-src)\s*=\s*("([^"]*)"|'([^']*)')/gi;
const LOADING_REL = /\brel\s*=\s*["']?(stylesheet|preload|prefetch|modulepreload|preconnect|dns-prefetch|icon|apple-touch-icon|manifest)\b/i;

function urlsIn(tag, attrs) {
  const out = [];
  for (const m of attrs.matchAll(ATTR)) {
    const [, name, , dq, sq] = m;
    const value = dq ?? sq ?? "";
    if (tag === "link") {
      if (name.toLowerCase() !== "href" || !LOADING_REL.test(attrs)) continue;
    } else if (name.toLowerCase() === "href") continue;
    const candidates = name.toLowerCase() === "srcset" ? value.split(",").map((s) => s.trim().split(/\s+/)[0]) : [value];
    out.push(...candidates.filter(Boolean));
  }
  return out;
}

let pages = 0;
for (const file of files(HTML_ROOT, (n) => n.endsWith(".html"))) {
  pages += 1;
  const html = readFileSync(file, "utf8");
  for (const tag of html.matchAll(RESOURCE_TAG)) {
    for (const url of urlsIn(tag[1].toLowerCase(), tag[2])) {
      if (!/^(https?:)?\/\//i.test(url)) continue; // relative, data:, blob:, #fragment
      let origin;
      try {
        origin = new URL(url.startsWith("//") ? `https:${url}` : url).origin;
      } catch {
        problems.push(`${file.slice(ROOT.length + 1)}: unparseable resource URL ${url}`);
        continue;
      }
      if (!ALLOWED_ORIGINS.has(origin)) problems.push(`${file.slice(ROOT.length + 1)}: <${tag[1]}> loads ${url}`);
    }
  }
}

if (!existsSync(HTML_ROOT)) {
  console.error(`No build output at ${HTML_ROOT}. Run "pnpm build:web" first.`);
  process.exit(1);
}
if (problems.length) {
  console.error(`Third-party origin check failed (${problems.length}):\n  ${[...new Set(problems)].join("\n  ")}`);
  console.error("Remove the dependency or resource, or add a reviewed origin to tools/origin-check.mjs.");
  process.exit(1);
}
console.log(`Origin check passed: ${manifests} manifests, ${pages} pre-rendered pages, no third-party resources or trackers.`);
