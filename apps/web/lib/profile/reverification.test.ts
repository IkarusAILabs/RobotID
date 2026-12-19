import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  REVERIFY_DEFAULT_MONTHS,
  REVERIFY_MONTHS_BY_PROPERTY,
  isDueForReverification,
  scheduleGroups,
  todayIso,
} from "./reverification";

const MIGRATIONS = join(__dirname, "../../../../supabase/migrations");

/** The reverify_months JSON as the migration inserts it. */
function migrationSchedule(): { default: number; by_property: Record<string, number> } {
  const file = readdirSync(MIGRATIONS).find((f) => f.endsWith("_reverification_schedule.sql"));
  if (!file) throw new Error("reverification migration not found");
  const sql = readFileSync(join(MIGRATIONS, file), "utf8");
  const match = /\('reverify_months',\s*'([^']+)'::jsonb/.exec(sql);
  if (!match) throw new Error("reverify_months value not found");
  return JSON.parse(match[1]!);
}

describe("re-verification schedule", () => {
  it("matches the database's policy parameter", () => {
    const db = migrationSchedule();
    expect(db.default).toBe(REVERIFY_DEFAULT_MONTHS);
    expect(db.by_property).toEqual(REVERIFY_MONTHS_BY_PROPERTY);
  });

  it("groups properties by interval, shortest first", () => {
    const groups = scheduleGroups();
    expect(groups.map((g) => g.months)).toEqual([6, 12, 36]);
    expect(groups[0]!.properties).toContain("deployment");
    expect(groups[2]!.properties).toEqual(["developer", "first_shown"]);
  });

  it("decides whether a date has arrived", () => {
    expect(isDueForReverification("2026-12-19", "2026-12-19")).toBe(true);
    expect(isDueForReverification("2026-12-18", "2026-12-19")).toBe(true);
    expect(isDueForReverification("2026-12-20", "2026-12-19")).toBe(false);
    expect(isDueForReverification(null, "2026-12-19")).toBe(false);
    expect(isDueForReverification("soon", "2026-12-19")).toBe(false);
  });

  it("gives today as a UTC day", () => {
    expect(todayIso(new Date("2026-12-19T23:30:00Z"))).toBe("2026-12-19");
  });
});
