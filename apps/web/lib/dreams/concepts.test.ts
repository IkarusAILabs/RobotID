import { describe, expect, it } from "vitest";
import {
  conceptCardAlt,
  imageSrc,
  parseConceptCards,
  parsePublishedConcept,
  parseWithdrawnConcept,
  plainPremise,
  projectedFrom,
  shorten,
  webUrl,
  type PublishedElement,
} from "./concepts";

const hash = "a".repeat(64);
const image = { path: `images/${hash}.png`, caption: "Caption", alt_text: "Alt" };
const element = (id: string, body: string, basis: string[] = []): PublishedElement => ({ id, body, tier: "HE", basis });

describe("published concepts (DNM-03)", () => {
  it("parses a published copy, and nothing else", () => {
    const concept = {
      slug: "test-kite", code_name: "TEST KITE", premise: "FICTIONAL. A kite.", version_no: 1, published_on: "2026-12-29",
      elements: [], perspectives: [], safeguards: [], panels: [], images: [image],
    };
    expect(parsePublishedConcept(concept)?.code_name).toBe("TEST KITE");
    expect(parsePublishedConcept(null)).toBeNull();
    expect(parsePublishedConcept({ ...concept, images: [{ ...image, path: "https://example.test/x.png" }] })).toBeNull();
  });

  it("leaves a broken row out of the list", () => {
    const good = { slug: "a", code_name: "A", premise: "FICTIONAL. A.", image };
    expect(parseConceptCards([good, { slug: "b" }])).toHaveLength(1);
    expect(parseConceptCards(null)).toEqual([]);
  });

  it("serves images from this site", () => {
    expect(imageSrc(image)).toBe(`/dreams-nightmares/images/${hash}.png`);
  });

  it("names what a hypothetical element is projected from", () => {
    const all = [element("1", "A real motor."), element("2", "A better motor.", ["1"])];
    expect(projectedFrom(all[1]!, all)).toBe("A real motor");
    expect(projectedFrom(all[0]!, all)).toBeUndefined();
  });

  it("links only to web addresses", () => {
    expect(webUrl("https://example.test")).toBe("https://example.test");
    expect(webUrl("javascript:alert(1)")).toBeNull();
  });

  it("starts the share card with the fiction label", () => {
    expect(conceptCardAlt({ code_name: "TEST", premise: "FICTIONAL. A kite." })).toBe(
      "SPECULATIVE CONCEPT — FICTIONAL. TEST. A kite. Not a real device.",
    );
    expect(plainPremise("FICTIONAL: A kite.")).toBe("A kite.");
    expect(shorten("one two three", 9)).toBe("one two…");
  });
});

it("parseWithdrawnConcept needs a name and a day", () => {
  const notice = { code_name: "TEST", withdrawn_on: "2026-12-30" };
  expect(parseWithdrawnConcept(notice)).toEqual(notice);
  expect(parseWithdrawnConcept(null)).toBeNull();
});
