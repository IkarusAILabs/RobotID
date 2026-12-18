import { test } from "node:test";
import assert from "node:assert/strict";
import { initialScripts, measure } from "../bundle-budget.mjs";

const html = `<link rel="modulepreload" href="/_next/static/chunks/a.js"/><script src="/_next/static/chunks/b.js" async></script><script src="/_next/static/chunks/a.js"></script><a href="/x.js">x</a><script src="/_next/static/chunks/polyfills.js" noModule=""></script>`;

test("collects distinct initial scripts, ignoring links", () => {
  assert.deepEqual(initialScripts(html), ["/_next/static/chunks/a.js", "/_next/static/chunks/b.js"]);
});

test("sums gzip size and flags three.js", () => {
  const chunks = { "/_next/static/chunks/a.js": "x".repeat(5000), "/_next/static/chunks/b.js": "new WebGLRenderer()" };
  const r = measure(html, (s) => chunks[s] ?? null);
  assert.equal(r.has3d, true);
  assert.ok(r.kb > 0 && r.kb < 1);
  assert.equal(measure(html, () => "plain").has3d, false);
});

test("flags server-only libraries in initial JS", () => {
  const chunks = { "/_next/static/chunks/a.js": "class ZodError extends Error{}", "/_next/static/chunks/b.js": "" };
  assert.deepEqual(measure(html, (s) => chunks[s] ?? null).serverOnly, ["zod"]);
  assert.deepEqual(measure(html, () => "plain").serverOnly, []);
});
