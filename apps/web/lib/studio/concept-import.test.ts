import { describe, expect, it } from "vitest";
import { buildConceptImport, mayCopy, parseConceptFile, quotesOf, type ConceptFile } from "./concept-import";

const file: ConceptFile = {
  format: "concept-draft-v1",
  code_name: "TEST TENT",
  sources: [{ key: "study", url: "https://example.test/tent", title: "Tent study", publisher: "Test Lab", tier: "T1" }],
  elements: [
    { key: "opens", type: "capability_claim", tier: "research_demonstrated:trl_3_4", body: "A tent opened by itself.", source: "study", quote: "It opened." },
    { key: "storm", type: "capability_claim", tier: "hypothetical_extrapolation", body: "It opens in a storm.", source: "study", quote: "It opened.", basis: ["opens"] },
    { key: "club", type: "scenario_element", tier: "fictional", body: "The made-up Tent Club." },
  ],
  perspectives: { dream: { human_benefits: "People stay dry.", companion: "Not everyone has one." } },
  safeguards: [{ type: "engineering", response: "It stops when it is stuck.", actor: "Tent Club", exists_today: false }],
  panels: [{ topic: "Why tents are slow", body: "Opening takes time and energy.", would_need: "More energy.", elements: ["opens"] }],
};
const problems = (over: object): string => {
  const p = parseConceptFile(JSON.stringify({ ...file, ...over }));
  return p.ok ? "" : p.problems.join(" ");
};
const withElement = (over: object) => ({ elements: [file.elements[0], { ...file.elements[1], ...over }, file.elements[2]] });

describe("importing a concept draft (DNX-01)", () => {
  it("reads a complete file", () => {
    expect(problems({})).toBe("");
    expect(quotesOf(file, "study")).toEqual(["It opened."]);
  });

  it("explains what is wrong with a file", () => {
    expect(parseConceptFile("{").ok).toBe(false);
    expect(problems({ format: "profile-draft-v1" })).toContain("format");
    expect(problems({ extra: 1 })).not.toBe("");
    expect(problems(withElement({ basis: ["gone"] }))).toContain("no element “gone”");
    expect(problems(withElement({ basis: ["club"] }))).toContain("not a research or emerging element");
    expect(problems(withElement({ source: "gone" }))).toContain("no source “gone”");
    expect(problems(withElement({ tier: "real" }))).toContain("Choose how real it is.");
    expect(problems({ elements: [file.elements[2]], panels: [] })).toContain("No element quotes it.");
    expect(problems({ perspectives: { dream: { who_benefits: "Everyone" } } })).toContain("no part called “who_benefits”");
    expect(problems({ panels: [{ ...file.panels[0], elements: ["gone"] }] })).toContain("no element “gone”");
    expect(problems({ safeguards: [{ ...file.safeguards[0], exists_today: true }] })).toContain("Name the real law");
  });

  it("builds what the database takes", () => {
    const doc = buildConceptImport(file, { study: "Page text" });
    expect(doc.sources[0]).toMatchObject({ key: "study", text: "Page text" });
    expect(doc.elements[0]).toMatchObject({ key: "opens", source: "study", tier_code: "research_demonstrated", trl_band: "trl_3_4" });
    expect(doc.elements[1]?.basis).toEqual(["opens"]);
    expect(doc.elements[2]?.source).toBeNull();
    expect(doc.perspectives.dream).toMatchObject({ companion: "Not everyone has one." });
    expect(doc.safeguards[0]).toMatchObject({ exists_today: false });
  });

  it("copies pages only from the listed publishers", () => {
    expect(mayCopy("https://seas.harvard.edu/news/x")).toBe(true);
    expect(mayCopy("https://arxiv.org/html/1")).toBe(true);
    for (const url of [
      "http://arxiv.org/html/1",
      "https://arxiv.org:8443/",
      "https://user:pass@arxiv.org/",
      "https://notarxiv.org/",
      "https://arxiv.org.example.test/",
      "https://localhost/",
      "https://169.254.169.254/latest",
      "arxiv.org",
    ]) {
      expect(mayCopy(url), url).toBe(false);
    }
  });
});
