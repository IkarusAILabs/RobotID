import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GLOSSARY, MATURITY_RULES, statusesFor } from "./method-rules";

const MIGRATIONS = join(__dirname, "../../../../supabase/migrations");

describe("the rules on the methods page", () => {
  it("give each deployment status the maturity label the database gives it", () => {
    const sql = readdirSync(MIGRATIONS)
      .filter((f) => f.endsWith(".sql"))
      .map((f) => readFileSync(join(MIGRATIONS, f), "utf8"))
      .join("\n");
    const inserts = [...sql.matchAll(/insert into content\.deployment_statuses\b[\s\S]*?;/g)].map((m) => m[0]).join("\n");
    const rows = [...inserts.matchAll(/\('[a-z_]+',\s*'([^']+)',\s*(?:'([a-z]+)'|null)/g)].map((m) => ({
      status: m[1],
      maturity: m[2] ?? null,
    }));
    expect(rows).toEqual(MATURITY_RULES);
  });

  it("group statuses by label, and keep the glossary in order", () => {
    expect(statusesFor("existing")).toBe("Commercially available, Operational, Discontinued");
    expect(statusesFor(null)).toBe("Status unclear");
    const terms = GLOSSARY.map((g) => g.term);
    expect(terms).toEqual([...terms].sort((a, b) => a.localeCompare(b, "en")));
  });
});
