#!/usr/bin/env node
// SEC-08: fails when the build could contact a third-party origin or ships a known tracker SDK
// (brief 5.1: no advertising or tracking SDKs; architecture_overview.md 9.2: the only third-party
// runtime origin is the Supabase project).
//
// 1. Dependencies: no workspace package.json may list a tracker or advertising SDK, and none may
//    be installed by another package (pnpm-lock.yaml).
// 2. Pre-rendered pages: every resource a page loads (script, stylesheet, image, frame, media,
//    preload) must be same-origin, a data: or blob: URI, or on the allow-list below.
//    Ordinary <a href> links are not resource loads and are ignored.
// 3. Scripts and styles sent to browsers: any web address in them must be on TEXT_HOSTS. This
//    covers code that only dynamic pages load. An address put together at run time is not seen
//    here; the browser tests (apps/web/e2e/origins.ts) and the CSP cover that.
//
// Run after `pnpm build:web`:  node tools/origin-check.mjs
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import console from "node:console";

const ROOT = resolve(import.meta.dirname, "..");
const HTML_ROOT = join(ROOT, "apps/web/.next/server/app");
const STATIC_ROOT = join(ROOT, "apps/web/.next/static");

// Hosts a page may load resources from, besides itself. Add a reviewed entry with a reason.
const ALLOWED_ORIGINS = new Set(
  [process.env.NEXT_PUBLIC_SUPABASE_URL].filter(Boolean).map((u) => new URL(u).origin),
);

// Hosts that appear in browser code as text and are never contacted: namespaces and the links in
// library error messages. Each was read in the built files on 2026-12-31. A new one fails the
// build: check that nothing is loaded from it, then add it with the reason.
const TEXT_HOSTS = new Set([
  "www.w3.org", // SVG and XHTML namespaces
  "react.dev", // React error messages
  "nextjs.org", // Next.js error messages
  "github.com", // library notes and error messages
  "tailwindcss.com", // licence comment in the stylesheet
  "docs.pmnd.rs", // react-three-fiber error message
  "json-schema.org", // zod: the names of JSON Schema versions, never fetched
]);

const TRACKER_PACKAGES = [
  /^@?google-analytics/, /^react-ga/, /^@vercel\/analytics/, /^@vercel\/speed-insights/, /^@segment\//,
  /^analytics-node/, /^mixpanel/, /^posthog/, /^@amplitude\//, /^amplitude-js/, /^@sentry\/browser/,
  /^@datadog\/browser/, /^logrocket/, /^@hotjar\//, /^hotjar/, /^fullstory/, /^@fullstory\//,
  /^@microsoft\/clarity/, /^plausible/, /^@heap\//, /^heap-api/, /^react-facebook-pixel/,
  /^@next\/third-parties/, /^react-gtm-module/, /^@googleads\//, /^adsbygoogle/,
];

function* files(dir, test) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p, test);
    else if (test(name)) yield p;
  }
}

export const isTracker = (name) => TRACKER_PACKAGES.some((re) => re.test(name));

/** Names of every installed package, including those other packages bring in. */
export function lockedPackages(lockfile) {
  const start = lockfile.indexOf("\npackages:\n");
  if (start < 0) return [];
  const end = lockfile.indexOf("\nsnapshots:\n", start);
  const section = lockfile.slice(start, end < 0 ? undefined : end);
  return [...new Set([...section.matchAll(/^ {2}'?(@?[^@'\s]+)@/gm)].map((m) => m[1]))];
}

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

/** What a page loads from an origin that is not allowed. */
export function pageProblems(html, allowed = ALLOWED_ORIGINS) {
  const out = [];
  for (const tag of html.matchAll(RESOURCE_TAG)) {
    for (const url of urlsIn(tag[1].toLowerCase(), tag[2])) {
      if (!/^(https?:)?\/\//i.test(url)) continue; // relative, data:, blob:, #fragment
      let origin;
      try {
        origin = new URL(url.startsWith("//") ? `https:${url}` : url).origin;
      } catch {
        out.push(`unparseable resource URL ${url}`);
        continue;
      }
      if (!allowed.has(origin)) out.push(`<${tag[1]}> loads ${url}`);
    }
  }
  return out;
}

/**
 * Hosts named in a script or stylesheet that are neither allowed origins nor known text: absolute
 * addresses, escaped ones, and quoted or url() addresses that start with "//". A host without a
 * dot is not on the internet (polyfills test themselves with "http://a").
 */
export function unknownHosts(code, allowed = ALLOWED_ORIGINS) {
  const known = new Set([...TEXT_HOSTS, ...[...allowed].map((o) => new URL(o).hostname)]);
  const found = new Set();
  const HOST = "([a-z0-9-]+(?:\\.[a-z0-9-]+)+)";
  for (const re of [
    new RegExp(`(?:https?|wss?):\\\\?/\\\\?/${HOST}`, "gi"),
    new RegExp(`(?:["'\`]|url\\()//${HOST}`, "gi"),
  ]) {
    for (const m of code.matchAll(re)) found.add(m[1].toLowerCase());
  }
  return [...found].filter((h) => !known.has(h)).sort();
}

function main() {
  if (!existsSync(HTML_ROOT) || !existsSync(STATIC_ROOT)) {
    console.error(`No build output at ${HTML_ROOT}. Run "pnpm build:web" first.`);
    process.exit(1);
  }
  const problems = [];
  const short = (file) => file.slice(ROOT.length + 1);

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
          if (isTracker(name)) problems.push(`${short(file)}: tracker or advertising package "${name}" (${field})`);
        }
      }
    }
  }
  const installed = lockedPackages(readFileSync(join(ROOT, "pnpm-lock.yaml"), "utf8"));
  if (installed.length === 0) problems.push("pnpm-lock.yaml: no packages found, so the format may have changed");
  for (const name of installed.filter(isTracker)) {
    problems.push(`pnpm-lock.yaml: tracker or advertising package "${name}" is installed`);
  }

  // 2. Pre-rendered pages
  let pages = 0;
  for (const file of files(HTML_ROOT, (n) => n.endsWith(".html"))) {
    pages += 1;
    for (const p of pageProblems(readFileSync(file, "utf8"))) problems.push(`${short(file)}: ${p}`);
  }

  // 3. Scripts and styles
  let assets = 0;
  for (const file of files(STATIC_ROOT, (n) => /\.(js|css)$/.test(n))) {
    assets += 1;
    for (const host of unknownHosts(readFileSync(file, "utf8"))) problems.push(`${short(file)}: names ${host}`);
  }
  if (assets === 0) problems.push(`${short(STATIC_ROOT)}: no scripts or styles found, so nothing was checked`);

  if (problems.length) {
    console.error(`Third-party origin check failed (${problems.length}):\n  ${[...new Set(problems)].join("\n  ")}`);
    console.error("Remove the dependency or resource, or add a reviewed host to tools/origin-check.mjs.");
    process.exit(1);
  }
  console.log(
    `Origin check passed: ${manifests} manifests, ${installed.length} installed packages, ${pages} pre-rendered pages, ` +
      `${assets} scripts and styles, no third-party resources or trackers.`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) main();
