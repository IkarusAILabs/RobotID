import { describe, expect, it } from "vitest";
import { PREPARED_PROFILES, preparedProfile } from "./prepared-profiles";
import {
  buildImportDoc,
  CHECKED_ON_FIELD,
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
  texts: { sheet: "Data sheet. Payload: 12 kg. Weight 30 kg." },
  titles: {},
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

  it("prepared profiles carry no source text and only maker-documented, quoted claims", () => {
    for (const p of PREPARED_PROFILES) {
      expect(p.sources.every((s) => s.text === undefined)).toBe(true);
      expect(p.claims.every((c) => c.evidence_class === "MD" && c.quotes.length > 0)).toBe(true);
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

  it("builds the database document with the pasted text and the checked date", () => {
    const parsed = parseProfileFile(file);
    if (!parsed.ok) throw new Error("fixture should parse");
    const built = buildImportDoc(parsed.file, input);
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const doc = built.doc as {
      entity: Record<string, unknown>;
      sources: { text: string }[];
      claims: Record<string, unknown>[];
    };
    expect(doc.entity.deployment_status_evidenced_on).toBe("2026-12-20");
    expect(doc.sources[0]!.text).toBe(input.texts.sheet);
    expect(doc.claims[0]).toMatchObject({
      value_raw_text: "12 kg",
      confidence: 0.4,
      show_unverified_label: true,
    });
  });

  it("asks for missing source text and a sensible date", () => {
    const parsed = parseProfileFile(file);
    if (!parsed.ok) throw new Error("fixture should parse");
    const built = buildImportDoc(parsed.file, {
      texts: { sheet: "short" },
      titles: {},
      checkedOn: "2027-01-01",
      today: "2026-12-20",
    });
    expect(built).toEqual({
      ok: false,
      errors: {
        [CHECKED_ON_FIELD]: expect.stringContaining("future"),
        [sourceTextField("sheet")]: expect.stringContaining("at least 20 characters"),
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
    expect(buildImportDoc(untitled, { ...input, titles: { sheet: "Bot sheet" } }).ok).toBe(true);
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
