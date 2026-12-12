import { z } from "zod";
import type { CaseArea, ReadinessCase } from "./cases";

/**
 * Early-access readiness content for signed-in readers (readiness content policy §9).
 * The text is not in this repository: editors import it in the Studio from the private
 * content repository into editorial.member_documents, and the site reads it through
 * member_document(s) (readers, notes removed) and studio_member_documents (editors).
 * Everything read from the database is validated here before it is rendered.
 */

const href = z.string().regex(/^(https:\/\/|\/)[^\s"<>]*$/);
export const InlineSchema = z.union([z.string(), z.object({ text: z.string().min(1), href })]);
export type Inline = z.infer<typeof InlineSchema>;

export const BlockSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("p"), content: z.array(InlineSchema) }),
  z.object({ kind: z.literal("ul"), items: z.array(z.array(InlineSchema)) }),
  z.object({ kind: z.literal("note"), text: z.string() }),
]);
export type Block = z.infer<typeof BlockSchema>;

export const SectionSchema = z.object({ id: z.string().regex(/^[a-z0-9-]+$/), heading: z.string().min(1), blocks: z.array(BlockSchema) });
export type DraftSection = z.infer<typeof SectionSchema>;

const PageBodySchema = z.object({
  summary: z.string().optional(),
  version: z.string().optional(),
  jurisdiction: z.string().optional(),
  status: z.string().optional(),
  sections: z.array(SectionSchema),
});

const CaseBodySchema = z.object({
  summary: z.string(),
  role: z.string(),
  minutes: z.number().int().positive(),
  steps: z
    .array(
      z.object({
        id: z.string(),
        situation: z.array(z.string()),
        question: z.string(),
        options: z
          .array(
            z.object({
              id: z.string(),
              text: z.string(),
              quality: z.enum(["strong", "partial", "risky"]),
              feedback: z.string(),
            }),
          )
          .min(2),
      }),
    )
    .min(1),
  debrief: z.array(z.string()),
  links: z.array(z.object({ href: z.string().regex(/^\/[^\s]*$/), label: z.string() })),
});

const Area = z.enum(["work", "home", "conflict"]);
const Base = { slug: z.string().regex(/^[a-z0-9][a-z0-9-]{2,79}$/), area: Area, title: z.string().min(3) };

export const MemberDocumentSchema = z.discriminatedUnion("kind", [
  z.object({ ...Base, kind: z.literal("page"), body: PageBodySchema }),
  z.object({ ...Base, kind: z.literal("case"), body: CaseBodySchema }),
]);
export type MemberDocument = z.infer<typeof MemberDocumentSchema>;
export type MemberPage = Extract<MemberDocument, { kind: "page" }>;

export const MemberListItemSchema = z.object({
  ...Base,
  kind: z.enum(["page", "case"]),
  summary: z.string().nullish(),
  minutes: z.number().nullish(),
});
export type MemberListItem = z.infer<typeof MemberListItemSchema>;

/** The import file: {"documents": [...]}. */
export const ImportSchema = z.object({
  documents: z.array(MemberDocumentSchema.and(z.object({ sort_order: z.number().int().optional() }))).min(1).max(50),
});

export function parseMemberDocument(raw: unknown): MemberDocument | null {
  const r = MemberDocumentSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** Parses a list, skipping malformed entries rather than failing the page. */
export function parseMemberList(raw: unknown): MemberListItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    const r = MemberListItemSchema.safeParse(x);
    return r.success ? [r.data] : [];
  });
}

export function parseStudioDocuments(raw: unknown): MemberDocument[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    const d = parseMemberDocument(x);
    return d ? [d] : [];
  });
}

export function memberHref(d: { kind: "page" | "case"; slug: string }): string {
  return d.kind === "case" ? `/ready/members/cases/${d.slug}` : `/ready/members/${d.slug}`;
}

export function asReadinessCase(d: Extract<MemberDocument, { kind: "case" }>): ReadinessCase {
  const area: CaseArea = d.area;
  return { slug: d.slug, area, title: d.title, ...d.body };
}

function inlineToMarkdown(parts: readonly Inline[]): string {
  return parts.map((x) => (typeof x === "string" ? x : `[${x.text}](${x.href})`)).join("");
}

/** Review copy of a page for counsel and policy reviewers, notes included. */
export function pageMarkdown(d: MemberPage): string {
  const out: string[] = [`# ${d.title}: draft for review`, ""];
  if (d.body.version) out.push(`- **Version:** ${d.body.version}`);
  if (d.body.jurisdiction) out.push(`- **Jurisdiction:** ${d.body.jurisdiction}`);
  if (d.body.status) out.push(`- **Status:** ${d.body.status}`);
  out.push("- Notes starting with **Review note** are questions for reviewers and are not shown to readers.", "");
  for (const s of d.body.sections) {
    out.push(`## ${s.heading}`, "");
    for (const b of s.blocks) {
      if (b.kind === "p") out.push(inlineToMarkdown(b.content), "");
      else if (b.kind === "ul") out.push(...b.items.map((i) => `- ${inlineToMarkdown(i)}`), "");
      else out.push(`> **Review note:** ${b.text}`, "");
    }
  }
  return out.join("\n");
}
