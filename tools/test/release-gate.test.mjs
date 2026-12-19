import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { brandNameStatus, openGatesFor, summary, validateGates } from "../release-gate.mjs";

const ROOT = join(import.meta.dirname, "../..");
const stages = { beta: "Beta", launch: "Launch" };
const open = {
  id: "EXT-01",
  title: "Trade-mark clearance result",
  owner: "Owner",
  stages: ["launch"],
  status: "open",
};
const closed = {
  id: "SEC-02",
  title: "RLS suite green in CI",
  owner: "Tech lead",
  stages: ["beta", "launch"],
  status: "closed",
  evidence: "supabase/tests",
  closed_on: "2026-12-19",
};
const opts = { today: "2026-12-19", pathExists: (p) => p === "supabase/tests" };

test("accepts a valid file", () => {
  assert.deepEqual(validateGates({ stages, gates: [open, closed] }, opts), []);
});

test("the repository's gates file is valid", () => {
  const doc = JSON.parse(readFileSync(join(ROOT, "release/gates.json"), "utf8"));
  assert.deepEqual(validateGates(doc, { today: "2999-01-01" }), []);
  assert.ok(
    openGatesFor(doc, "public_release").some((g) => g.id === "EXT-01"),
    "the naming gate starts open",
  );
});

test("a closed gate needs evidence that exists and a past date", () => {
  const p = validateGates(
    {
      stages,
      gates: [
        { ...closed, evidence: undefined },
        { ...closed, id: "SEC-03", evidence: "missing/file" },
        { ...closed, id: "SEC-04", closed_on: "2027-01-01" },
        { ...closed, id: "SEC-05", evidence: "http://example.com" },
      ],
    },
    opts,
  );
  assert.equal(p.length, 4);
  assert.ok(p[0].includes("needs evidence"));
  assert.ok(p[2].includes("future"));
});

test("an https link is acceptable evidence", () => {
  assert.deepEqual(
    validateGates({ stages, gates: [{ ...closed, evidence: "https://example.com/letter" }] }, opts),
    [],
  );
});

test("rejects duplicate ids, unknown stages, bad status and an open gate with evidence", () => {
  const p = validateGates(
    {
      stages,
      gates: [
        open,
        { ...open },
        { ...open, id: "EXT-02", stages: ["moon"] },
        { ...open, id: "EXT-03", status: "done" },
        { ...open, id: "EXT-04", evidence: "x" },
      ],
    },
    opts,
  );
  assert.equal(p.length, 4);
});

test("lists a stage's open gates and summarises them", () => {
  const doc = { stages, gates: [open, closed] };
  assert.deepEqual(
    openGatesFor(doc, "launch").map((g) => g.id),
    ["EXT-01"],
  );
  assert.deepEqual(openGatesFor(doc, "beta"), []);
  assert.ok(
    summary(doc, "launch").includes("| EXT-01 | Trade-mark clearance result | Owner | **open** |"),
  );
});

test("reads the product name status from brand.ts", () => {
  assert.equal(
    brandNameStatus(readFileSync(join(ROOT, "packages/ui/src/tokens/brand.ts"), "utf8")),
    "pending-clearance",
  );
  assert.equal(brandNameStatus("nothing here"), null);
});
