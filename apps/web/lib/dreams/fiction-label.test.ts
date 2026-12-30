import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { FICTION_LABEL } from "@platform/ui";
import { parseConceptCards, parsePublishedConcept } from "./concepts";

/*
 * DNM-06: a new page cannot show a published concept without the fiction label. The integration
 * test (workflow-import.spec.ts) checks the same surfaces as a reader sees them.
 */
const WEB = join(__dirname, "../..");
const sources = ["app", "components", "lib"].flatMap((dir) =>
  readdirSync(join(WEB, dir), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    .map((f) => join(WEB, dir, f)),
);
const read = (file: string) => readFileSync(file, "utf8");
const using = (pattern: RegExp) => sources.filter((f) => pattern.test(read(f))).map((f) => relative(WEB, f)).sort();

/** Everything that reads a published concept, and how it is labelled. Add a new one here. */
const SURFACES: Record<string, "banner" | "in the picture" | "addresses only"> = {
  "app/dreams-nightmares/page.tsx": "banner",
  "app/dreams-nightmares/concepts/[slug]/page.tsx": "banner",
  "app/dreams-nightmares/foundations/page.tsx": "banner",
  "app/dreams-nightmares/safeguards/page.tsx": "banner",
  "app/dreams-nightmares/concepts/[slug]/card/route.tsx": "in the picture",
  "app/sitemap.ts": "addresses only",
};

describe("the fiction label on every surface (DNM-06)", () => {
  it("knows every file that shows a published concept", () => {
    expect(using(/from "[./]*\/lib\/dreams\/load"/)).toEqual(Object.keys(SURFACES).sort());
    expect(using(/rpc\("published_concepts?"/)).toEqual(["lib/dreams/load.ts"]);
  });

  it("shows the label on each of them", () => {
    for (const [file, how] of Object.entries(SURFACES)) {
      const text = read(join(WEB, file));
      if (how === "banner") expect(text, file).toMatch(/<FictionBanner\b/);
      if (how === "in the picture") expect(text, file).toContain("{FICTION_LABEL}");
    }
  });

  it("starts every caption with the label, even if the stored one does not", () => {
    const path = `images/${"a".repeat(64)}.png`;
    const image = (caption: string) => ({ path, caption, alt_text: "Alt" });
    const card = { slug: "a", code_name: "A", premise: "FICTIONAL. A." };
    const stored = `${FICTION_LABEL}. Artist's concept by Test Artist.`;
    expect(parseConceptCards([{ ...card, image: image(stored) }])[0]?.image?.caption).toBe(stored);
    expect(parseConceptCards([{ ...card, image: image("A lamp.") }])[0]?.image?.caption).toBe(`${FICTION_LABEL}. A lamp.`);
    const concept = parsePublishedConcept({
      ...card, version_no: 1, published_on: "2026-12-29", elements: [], perspectives: [], safeguards: [], panels: [], images: [image("A lamp.")],
    });
    expect(concept?.images[0]?.caption).toBe(`${FICTION_LABEL}. A lamp.`);
  });
});
