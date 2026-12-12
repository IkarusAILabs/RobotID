import { describe, expect, it } from "vitest";
import { ImportSchema, asReadinessCase, memberHref, pageMarkdown, parseMemberDocument, parseMemberList } from "./members";

const page = {
  slug: "sample-page",
  kind: "page",
  area: "home",
  title: "Sample page",
  body: {
    version: "Draft 1",
    sections: [
      {
        id: "a",
        heading: "First",
        blocks: [
          { kind: "p", content: ["Read ", { text: "this", href: "https://example.org" }, "."] },
          { kind: "ul", items: [["One"], ["Two"]] },
          { kind: "note", text: "Check this" },
        ],
      },
    ],
  },
};
const kase = {
  slug: "sample-case",
  kind: "case",
  area: "conflict",
  title: "Sample case",
  body: {
    summary: "S",
    role: "R",
    minutes: 3,
    steps: [{ id: "s1", situation: ["x"], question: "Q?", options: [
      { id: "a", text: "A", quality: "strong", feedback: "F" },
      { id: "b", text: "B", quality: "risky", feedback: "G" },
    ] }],
    debrief: ["D"],
    links: [{ href: "/ready", label: "Be ready" }],
  },
};

describe("members content", () => {
  it("parses pages and cases and rejects bad shapes", () => {
    expect(parseMemberDocument(page)?.kind).toBe("page");
    expect(parseMemberDocument(kase)?.kind).toBe("case");
    expect(parseMemberDocument({ ...page, slug: "Bad Slug" })).toBeNull();
    expect(parseMemberDocument({ ...kase, body: { ...kase.body, steps: [] } })).toBeNull();
    // Links must be https or on this site.
    const bad = structuredClone(page);
    (bad.body.sections[0]!.blocks[0] as { content: unknown[] }).content[1] = { text: "x", href: "javascript:alert(1)" };
    expect(parseMemberDocument(bad)).toBeNull();
  });

  it("turns a case into a runnable case and builds links", () => {
    const d = parseMemberDocument(kase);
    if (d?.kind !== "case") throw new Error("expected a case");
    expect(asReadinessCase(d).steps).toHaveLength(1);
    expect(memberHref(d)).toBe("/ready/members/cases/sample-case");
    expect(memberHref({ kind: "page", slug: "home-safety" })).toBe("/ready/members/home-safety");
  });

  it("skips malformed list entries", () => {
    expect(parseMemberList([{ slug: "sample-page", kind: "page", area: "home", title: "Sample", summary: null }, { nope: 1 }])).toHaveLength(1);
    expect(parseMemberList(null)).toEqual([]);
  });

  it("writes a review copy with notes", () => {
    const d = parseMemberDocument(page);
    if (d?.kind !== "page") throw new Error("expected a page");
    const md = pageMarkdown(d);
    expect(md).toContain("## First");
    expect(md).toContain("[this](https://example.org)");
    expect(md).toContain("> **Review note:** Check this");
  });

  it("validates an import file", () => {
    expect(ImportSchema.safeParse({ documents: [page, kase] }).success).toBe(true);
    expect(ImportSchema.safeParse({ documents: [] }).success).toBe(false);
  });
});
