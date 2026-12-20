import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MODEL_SCENES } from "@platform/viewer3d";
import { explorerModel } from "../explore/models";
import { BODY_FORMS, BODY_FORM_CODES, bodyFormByCode, isBodyFormCode } from "./body-forms";
import { CATEGORY_CODES } from "./categories";

const migration = readFileSync(
  join(__dirname, "../../../../supabase/migrations/20261228000001_profile_placement.sql"),
  "utf8",
);

/** The quoted codes in the array a util function returns, in order. */
function sqlCodes(fn: string): string[] {
  const body = migration.slice(migration.indexOf(`function util.${fn}()`));
  const list = body.slice(body.indexOf("array["), body.indexOf("]::text[]"));
  return [...list.matchAll(/'([a-z_]+)'/g)].map((m) => m[1] as string);
}

describe("body forms", () => {
  it("lists every code once, matching the database", () => {
    expect(BODY_FORMS.map((f) => f.code)).toEqual([...BODY_FORM_CODES]);
    expect(sqlCodes("body_form_codes")).toEqual([...BODY_FORM_CODES]);
  });

  it("uses the same category codes as the database", () => {
    expect(sqlCodes("robot_category_codes")).toEqual([...CATEGORY_CODES]);
  });

  it("links each body form only to an illustrative model that exists, with a phrase for the link", () => {
    for (const f of BODY_FORMS) {
      if (!f.explorerModel) {
        expect(f.modelPhrase, f.code).toBeNull();
        continue;
      }
      expect(MODEL_SCENES[f.explorerModel], f.code).toBeDefined();
      expect(explorerModel(f.explorerModel), f.code).not.toBeNull();
      expect(f.modelPhrase, f.code).toMatch(/^an illustrative /);
    }
  });

  it("finds forms by code and rejects others", () => {
    expect(bodyFormByCode("quadruped")?.explorerModel).toBe("quadruped");
    expect(bodyFormByCode(null)).toBeNull();
    expect(bodyFormByCode("tank")).toBeNull();
    expect(isBodyFormCode("robot_arm")).toBe(true);
    expect(isBodyFormCode("tank")).toBe(false);
  });
});
