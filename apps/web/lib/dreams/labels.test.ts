import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CLASSIFICATION_TIERS } from "@platform/ui";
import { TIER_GUIDE } from "./labels";

const MIGRATIONS = join(__dirname, "../../../../supabase/migrations");

describe("how futures and fiction are labelled (DNM-10)", () => {
  it("explains each tier with the source rules the database applies", () => {
    const sql = readdirSync(MIGRATIONS)
      .filter((f) => f.endsWith(".sql"))
      .map((f) => readFileSync(join(MIGRATIONS, f), "utf8"))
      .join("\n");
    const insert = /insert into content\.classification_tiers\b[\s\S]*?;/.exec(sql)?.[0] ?? "";
    const rows = [...insert.matchAll(/\('[a-z_]+', '([A-Z]+)'[\s\S]*?\[\], (true|false), (true|false), \d\)|\('fictional', '(FIC)'[^)]*?'\{\}', (true|false), (true|false), \d\)/g)].map(
      (m) => ({ tier: m[1] ?? m[4], sourced: (m[2] ?? m[5]) === "true", projected: (m[3] ?? m[6]) === "true" }),
    );
    expect(rows).toEqual(
      CLASSIFICATION_TIERS.map((tier) => ({
        tier,
        sourced: TIER_GUIDE[tier].sourced,
        projected: TIER_GUIDE[tier].projected,
      })),
    );
  });
});
