import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "../..");
const MIGRATIONS = join(ROOT, "supabase/migrations");
const inventory = readFileSync(join(ROOT, "docs/compliance/data-inventory.md"), "utf8");
const sql = readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith(".sql"))
  .map((f) => readFileSync(join(MIGRATIONS, f), "utf8"))
  .join("\n");

/** Every table with a column for a reader, and every table in the schemas that hold readers' data. */
function personalTables() {
  const found = new Set();
  for (const [, name, columns] of sql.matchAll(/^create table (?:if not exists )?([a-z_]+\.[a-z0-9_]+) \(([\s\S]*?)^\);/gm)) {
    if (/^(account|learning|marketplace)\./.test(name) || /^\s*(user_id|reporter_user_id|email|contact_email)\s/m.test(columns)) {
      found.add(name);
    }
  }
  return [...found].sort();
}

test("finds the tables that hold personal data", () => {
  const tables = personalTables();
  for (const known of ["account.users", "learning.case_reflections", "editorial.error_reports", "ops.auth_user_deletions"]) {
    assert.ok(tables.includes(known), known);
  }
});

test("the inventory lists each of them", () => {
  assert.deepEqual(personalTables().filter((t) => !inventory.includes(`\`${t}\``)), []);
});

test("the inventory does not present itself as approved", () => {
  assert.match(inventory, /Status: draft for review/);
  assert.match(inventory, /Lawful bases are proposals/);
});
