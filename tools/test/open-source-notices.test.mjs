import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { collect, licenceOf, noticesText } from "../open-source-notices.mjs";

/** A small pnpm-style install: packages in .pnpm, linked into node_modules. */
function install(t) {
  const root = mkdtempSync(join(tmpdir(), "notices-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = (path, body) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof body === "string" ? body : JSON.stringify(body));
  };
  const link = (target, path) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    symlinkSync(join(root, target), join(root, path), "dir");
  };
  const store = (name) => `node_modules/.pnpm/${name}@1.0.0/node_modules/${name}`;

  file("app/package.json", { name: "@platform/web", dependencies: { "@platform/ui": "*", next: "1" }, devDependencies: { tester: "1" } });
  file("ui/package.json", { name: "@platform/ui", dependencies: { small: "1" } });
  file(`${store("next")}/package.json`, { name: "next", version: "1.0.0", license: "MIT", dependencies: { small: "1" }, optionalDependencies: { "other-os": "1" } });
  file(`${store("next")}/license.md`, "MIT text\r\nCopyright Next");
  file(`${store("next")}/dist/compiled/inner/LICENSE`, "Inner text");
  file(`${store("next")}/dist/compiled/@scope/part/package.json`, { name: "part", license: "ISC" });
  file(`${store("next")}/dist/compiled/loose.js`, "code");
  file(`${store("small")}/package.json`, { name: "small", version: "1.0.0", license: "MIT", author: { name: "Sam" } });
  file(`${store("small")}/license.js`, "not a licence text");
  file(`${store("tester")}/package.json`, { name: "tester", version: "1.0.0", license: "MIT" });
  link("ui", "app/node_modules/@platform/ui");
  link(store("next"), "app/node_modules/next");
  link(store("tester"), "app/node_modules/tester");
  link(store("small"), "ui/node_modules/small");
  link(store("small"), "node_modules/.pnpm/next@1.0.0/node_modules/small");
  return { root, file };
}

test("lists production packages once, with what they carry, and leaves out the rest", (t) => {
  const { root } = install(t);
  const { packages, problems } = collect(join(root, "app"));
  assert.deepEqual(problems, []);
  assert.deepEqual(
    packages.map((p) => [p.name, p.licence, p.includedIn]),
    [
      ["@scope/part", "ISC", "next"],
      ["inner", null, "next"],
      ["next", "MIT", null],
      ["small", "MIT", null],
    ],
  );
});

test("the text file has each licence text, and says which packages have none", (t) => {
  const { root } = install(t);
  const text = noticesText(collect(join(root, "app")).packages);
  assert.match(text, /next 1\.0\.0\n=+\n\nMIT text\nCopyright Next/);
  assert.match(text, /inner \(included in next\)/);
  assert.match(text, /small 1\.0\.0: MIT, by Sam/);
  assert.doesNotMatch(text, /not a licence text|tester/);
});

test("reports a package that is missing or names no licence", (t) => {
  const { root, file } = install(t);
  file("ui/package.json", { name: "@platform/ui", dependencies: { absent: "1", small: "1" } });
  file("node_modules/.pnpm/small@1.0.0/node_modules/small/package.json", { name: "small", version: "1.0.0" });
  assert.deepEqual(collect(join(root, "app")).problems.sort(), [
    "absent, needed by @platform/ui, is not installed.",
    "small@1.0.0 does not say which licence it has.",
  ]);
});

test("reads the older ways of naming a licence", () => {
  assert.equal(licenceOf({ license: { type: "MIT" } }), "MIT");
  assert.equal(licenceOf({ licenses: [{ type: "MIT" }, { type: "Apache-2.0" }] }), "MIT OR Apache-2.0");
  assert.equal(licenceOf({}), null);
});
