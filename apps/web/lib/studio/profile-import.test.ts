import { describe, expect, it } from "vitest";
import { PREPARED_PROFILES, preparedProfile } from "./prepared-profiles";
import { isSoftwareClaim } from "../profile/properties";
import {
  buildImportDoc,
  CHECKED_ON_FIELD,
  CONFIRM_FIELD,
  parseProfileFile,
  sourceTextField,
  sourceTitleField,
  splitImportError,
} from "./profile-import";

const file = {
  format: "profile-draft-v1",
  entity: {
    canonical_name: "Test Bot",
    slug: "test-bot",
    deployment_status_code: "prototype",
    summary: "A test robot.",
    non_affiliation_name: "Example Maker",
  },
  sources: [
    {
      key: "sheet",
      url: "https://example.test/bot",
      publisher: "Example Maker",
      title: "Data sheet",
      tier: "T2",
      fetch_mode: "full",
    },
  ],
  claims: [
    {
      property: "payload_kg",
      value: "12 kg",
      unit: "kg",
      evidence_class: "MD",
      confidence: "low",
      quotes: [{ source: "sheet", quote: "Payload: 12 kg" }],
    },
  ],
};
const input = {
  sources: {
    sheet: { text: "Data sheet. Payload: 12 kg. Weight 30 kg.", capture: "server_copy" as const },
  },
  confirmed: true,
  checkedOn: "2026-12-20",
  today: "2026-12-20",
};

describe("profile import files", () => {
  it("every prepared profile is a valid file with a unique address", () => {
    for (const p of PREPARED_PROFILES) expect(parseProfileFile(p)).toEqual({ ok: true, file: p });
    const slugs = PREPARED_PROFILES.map((p) => p.entity.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(preparedProfile("spot")?.entity.canonical_name).toBe("Spot");
    expect(preparedProfile("nope")).toBeUndefined();
  });

  it("every prepared profile says what kind of body it has, and places it unless no category fits", () => {
    for (const p of PREPARED_PROFILES) {
      expect(p.entity.body_form, p.entity.slug).toBeDefined();
      if (p.entity.slug !== "unitree-go2") expect(p.entity.categories?.length, p.entity.slug).toBeGreaterThan(0);
    }
  });

  it("refuses unknown categories and body forms, and passes the placement to the import", () => {
    const badCategory = { ...file, entity: { ...file.entity, categories: ["weapons"] } };
    const badForm = { ...file, entity: { ...file.entity, body_form: "tank" } };
    expect(parseProfileFile(badCategory).ok).toBe(false);
    expect(parseProfileFile(badForm).ok).toBe(false);
    const placed = parseProfileFile({ ...file, entity: { ...file.entity, categories: ["research"], body_form: "robot_arm" } });
    expect(placed.ok).toBe(true);
  });

  it("every prepared capability claim has a capability class for Connections", () => {
    const caps = PREPARED_PROFILES.flatMap((p) => p.claims.filter((c) => c.property === "capability"));
    expect(caps.length).toBeGreaterThan(0);
    expect(caps.every((c) => typeof c.capability_class === "string")).toBe(true);
  });

  it("prepared profiles carry no source text and only quoted claims: maker-documented, or publicly reported from trade press", () => {
    for (const p of PREPARED_PROFILES) {
      expect(p.sources.every((s) => s.text === undefined)).toBe(true);
      const tier = new Map(p.sources.map((s) => [s.key, s.tier]));
      for (const c of p.claims) {
        expect(c.quotes.length, p.entity.slug).toBeGreaterThan(0);
        if (c.evidence_class === "PR") expect(c.quotes.every((q) => tier.get(q.source) === "T4"), p.entity.slug).toBe(true);
        else expect(c.evidence_class, p.entity.slug).toBe("MD");
      }
    }
  });

  it("every prepared profile documents its software stack", () => {
    for (const p of PREPARED_PROFILES) {
      expect(p.claims.filter(isSoftwareClaim).length, p.entity.slug).toBeGreaterThan(0);
    }
  });

  it("accepts JSON text and explains bad files", () => {
    expect(parseProfileFile(JSON.stringify(file)).ok).toBe(true);
    expect(parseProfileFile("{not json")).toEqual({
      ok: false,
      problems: [expect.stringContaining("not valid JSON")],
    });
    const unknownSource = {
      ...file,
      claims: [{ ...file.claims[0], quotes: [{ source: "other", quote: "x" }] }],
    };
    expect(parseProfileFile(unknownSource)).toEqual({
      ok: false,
      problems: [expect.stringContaining('names the source "other"')],
    });
    const capability = { ...file, claims: [{ ...file.claims[0], property: "capability" }] };
    expect(parseProfileFile(capability)).toEqual({
      ok: false,
      problems: [expect.stringContaining("needs a capability status")],
    });
    const badStatus = { ...file, entity: { ...file.entity, deployment_status_code: "everywhere" } };
    expect(parseProfileFile(badStatus).ok).toBe(false);
  });

  it("builds the database document with the copied text, the confirmation and the checked date", () => {
    const parsed = parseProfileFile(file);
    if (!parsed.ok) throw new Error("fixture should parse");
    const built = buildImportDoc(parsed.file, input);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const doc = built.doc as {
      editor_confirmed_read: boolean;
      entity: Record<string, unknown>;
      sources: Record<string, unknown>[];
      claims: Record<string, unknown>[];
    };
    expect(doc.editor_confirmed_read).toBe(true);
    expect(doc.entity.deployment_status_evidenced_on).toBe("2026-12-20");
    expect(doc.sources[0]).toMatchObject({
      text: input.sources.sheet.text,
      capture: "server_copy",
      fetch_mode: "full",
    });
    expect(doc.claims[0]).toMatchObject({
      value_raw_text: "12 kg",
      confidence: 0.4,
      show_unverified_label: true,
    });
  });

  it("needs the confirmation and a sensible date, and names missing quotes", () => {
    const parsed = parseProfileFile(file);
    if (!parsed.ok) throw new Error("fixture should parse");
    expect(
      buildImportDoc(parsed.file, { ...input, confirmed: false, checkedOn: "2027-01-01" }),
    ).toEqual({
      ok: false,
      errors: {
        [CONFIRM_FIELD]: expect.stringContaining("Confirm"),
        [CHECKED_ON_FIELD]: expect.stringContaining("future"),
      },
    });
    const changed = {
      sheet: { text: "Data sheet. Payload: 13 kg. Weight 30 kg.", capture: "server_copy" as const },
    };
    expect(buildImportDoc(parsed.file, { ...input, sources: changed })).toEqual({
      ok: false,
      errors: {
        [sourceTextField("sheet")]: expect.stringMatching(
          /does not contain “Payload: 12 kg”.*page may have changed/,
        ),
      },
    });
    const pasted = { sheet: { text: "Specifications. Payload:\n12  kg, tested.", capture: "editor_paste" as const } };
    expect(buildImportDoc(parsed.file, { ...input, sources: pasted }).ok).toBe(true);
    expect(buildImportDoc(parsed.file, { ...input, sources: {} })).toEqual({
      ok: false,
      errors: {
        [sourceTextField("sheet")]: expect.stringContaining(
          "Paste the lines that contain these quotes: “Payload: 12 kg”",
        ),
      },
    });
    const untitled = {
      ...parsed.file,
      sources: [{ ...parsed.file.sources[0]!, title: undefined }],
    };
    expect(buildImportDoc(untitled, input)).toEqual({
      ok: false,
      errors: { [sourceTitleField("sheet")]: expect.stringContaining("browser tab") },
    });
    const titled = { sheet: { ...input.sources.sheet, title: "Bot sheet" } };
    expect(buildImportDoc(untitled, { ...input, sources: titled }).ok).toBe(true);
  });

  it("splits the database's import errors into item and cause", () => {
    expect(
      splitImportError(
        "import_failed: claim 2 (mass_kg) quote 1 — quote_not_found: the quote is not word-for-word",
      ),
    ).toEqual({
      item: "claim 2 (mass_kg) quote 1",
      cause: "quote_not_found: the quote is not word-for-word",
    });
    expect(splitImportError("something else")).toEqual({ item: null, cause: "something else" });
  });
});
