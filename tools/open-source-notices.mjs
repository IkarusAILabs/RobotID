#!/usr/bin/env node
// TRU-06: the open-source notices of the web app, generated from the installed packages.
//
// Starts at apps/web, follows production dependencies (through the workspace packages), and writes
//   apps/web/generated/open-source.json      the list shown at /licences/open-source
//   apps/web/public/licences/open-source.txt every licence and notice text, linked from that page
// Software that a package carries inside itself (Next.js does) is listed under that package.
//
// Runs at the start of `next build` (apps/web package.json). There it only warns, so a missing
// notice never stops a deploy; CI runs it with --check, which fails and writes nothing.
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = resolve(import.meta.dirname, "..");
const WORKSPACE_SCOPE = "@platform/";
// Build tools whose own code ends up in what readers download.
const SHIPPED_BUILD_TOOLS = ["tailwindcss"];
// Folders of third-party code that a package carries inside itself.
const CARRIED = { next: "dist/compiled" };
const TEXT_FILE = /^(licen[cs]e|copying|notice|third[-_]?party)/i;
const NOT_TEXT = /\.(js|cjs|mjs|ts|json|map)$/i;

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

/** The folder of an installed package, looked up the way Node does, or null. */
export function findPackage(name, from) {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, "node_modules", name);
    if (existsSync(join(candidate, "package.json"))) return realpathSync(candidate);
    if (dirname(dir) === dir) return null;
  }
}

export function licenceOf(pkg) {
  const one = (l) => (typeof l === "string" ? l : l?.type);
  const found = Array.isArray(pkg.licenses) ? pkg.licenses.map(one).filter(Boolean).join(" OR ") : one(pkg.license);
  return found || null;
}

/** Licence and notice texts in a package folder. */
export function textsIn(dir) {
  return readdirSync(dir)
    .filter((n) => TEXT_FILE.test(n) && !NOT_TEXT.test(n) && statSync(join(dir, n)).isFile())
    .sort()
    .map((n) => readFileSync(join(dir, n), "utf8").replace(/\r\n/g, "\n").trim())
    .filter(Boolean);
}

function carriedIn(parent, dir) {
  if (!existsSync(dir)) return [];
  const names = readdirSync(dir).flatMap((n) =>
    n.startsWith("@") ? readdirSync(join(dir, n)).map((m) => `${n}/${m}`) : [n],
  );
  return names.flatMap((name) => {
    const folder = join(dir, name);
    if (!statSync(folder).isDirectory()) return [];
    const manifest = join(folder, "package.json");
    const pkg = existsSync(manifest) ? readJson(manifest) : {};
    const texts = textsIn(folder);
    const licence = licenceOf(pkg);
    if (!licence && texts.length === 0) return [];
    return [{ name, version: pkg.version ?? null, licence, author: null, includedIn: parent, texts }];
  });
}

const authorOf = (pkg) => (typeof pkg.author === "string" ? pkg.author : pkg.author?.name) ?? null;

/** Every production package reachable from the app, and the problems found on the way. */
export function collect(appDir) {
  const packages = new Map();
  const problems = [];
  const visited = new Set();

  function visit(dir) {
    if (visited.has(dir)) return;
    visited.add(dir);
    const pkg = readJson(join(dir, "package.json"));
    if (dir !== start && !pkg.name.startsWith(WORKSPACE_SCOPE)) add(dir, pkg);
    const optional = pkg.optionalDependencies ?? {};
    for (const name of Object.keys({ ...pkg.dependencies, ...optional })) {
      const found = findPackage(name, dir);
      if (found) visit(found);
      // Optional packages are often for another operating system.
      else if (!(name in optional)) problems.push(`${name}, needed by ${pkg.name}, is not installed.`);
    }
  }

  function add(dir, pkg) {
    const key = `${pkg.name}@${pkg.version}`;
    if (packages.has(key)) return;
    const licence = licenceOf(pkg);
    if (!licence) problems.push(`${key} does not say which licence it has.`);
    packages.set(key, { name: pkg.name, version: pkg.version, licence, author: authorOf(pkg), includedIn: null, texts: textsIn(dir) });
    if (CARRIED[pkg.name]) {
      for (const c of carriedIn(pkg.name, join(dir, CARRIED[pkg.name]))) packages.set(`${key}>${c.name}`, c);
    }
  }

  const start = realpathSync(appDir);
  visit(start);
  for (const name of SHIPPED_BUILD_TOOLS) {
    const dir = findPackage(name, start);
    if (dir) add(dir, readJson(join(dir, "package.json")));
  }
  const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  return { packages: [...packages.values()].sort(byName), problems };
}

const label = (p) => `${p.name}${p.version ? ` ${p.version}` : ""}${p.includedIn ? ` (included in ${p.includedIn})` : ""}`;

/** One text file: each distinct licence text once, under the packages it covers. */
export function noticesText(packages) {
  const byText = new Map();
  for (const p of packages) for (const t of p.texts) byText.set(t, [...(byText.get(t) ?? []), p]);
  const line = "=".repeat(78);
  const parts = [
    "Open-source software used by this website.",
    "Each licence below applies to the packages named above it.",
  ];
  for (const [text, covered] of byText) parts.push(`${line}\n${covered.map(label).join("\n")}\n${line}\n\n${text}`);
  const without = packages.filter((p) => p.texts.length === 0);
  if (without.length > 0) {
    const rows = without.map((p) => `${label(p)}: ${p.licence ?? "licence not stated"}${p.author ? `, by ${p.author}` : ""}`);
    parts.push(`${line}\nThese packages name their licence but do not include its text\n${line}\n\n${rows.join("\n")}`);
  }
  return `${parts.join("\n\n")}\n`;
}

function main(check) {
  const app = join(ROOT, "apps/web");
  const { packages, problems } = collect(app);
  const without = packages.filter((p) => p.texts.length === 0);
  console.log(`Open-source notices: ${packages.length} packages, ${without.length} without a licence text.`);
  for (const p of problems) console.warn(`  ${p}`);
  if (check) {
    for (const p of without) console.log(`  No licence text: ${label(p)} (${p.licence ?? "not stated"})`);
    return problems.length > 0 || packages.length === 0 ? 1 : 0;
  }
  mkdirSync(join(app, "generated"), { recursive: true });
  mkdirSync(join(app, "public/licences"), { recursive: true });
  const list = packages.map(({ name, version, licence, includedIn }) => ({ name, version, licence, includedIn }));
  writeFileSync(join(app, "generated/open-source.json"), `${JSON.stringify({ packages: list })}\n`);
  writeFileSync(join(app, "public/licences/open-source.txt"), noticesText(packages));
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes("--check");
  try {
    process.exitCode = main(check);
  } catch (error) {
    console.error(`Open-source notices could not be generated: ${error.message}`);
    process.exitCode = check ? 1 : 0;
  }
}
