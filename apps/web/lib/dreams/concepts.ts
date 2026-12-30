import { z } from "zod";
import { FICTION_LABEL } from "@platform/ui";
import { panelSchema, perspectiveSchema, safeguardSchema } from "../studio/concept-elements";

/** Published fictional concepts (DNM-03): the approved copy, never the Studio's working text. */
const IMAGE_PATH = /^images\/([0-9a-f]{64}\.(?:png|webp|jpg))$/;
export const IMAGE_NAME = /^[0-9a-f]{64}\.(png|webp|jpg)$/;

/** The database writes the label into every caption. A caption without it would still get it here. */
const captionSchema = z.string().transform((c) => (c.startsWith(FICTION_LABEL) ? c : `${FICTION_LABEL}. ${c}`));
const imageSchema = z.object({ path: z.string().regex(IMAGE_PATH), caption: captionSchema, alt_text: z.string() });
export type PublishedImage = z.infer<typeof imageSchema>;

const elementSchema = z.object({
  id: z.string(),
  body: z.string(),
  tier: z.enum(["RTF", "RDC", "ED", "HE", "FIC"]),
  target: z.boolean().nullish(),
  source_title: z.string().nullish(),
  source_url: z.string().nullish(),
  publisher: z.string().nullish(),
  basis: z.array(z.string()).default([]),
});
export type PublishedElement = z.infer<typeof elementSchema>;

const conceptSchema = z.object({
  slug: z.string(),
  code_name: z.string(),
  premise: z.string(),
  version_no: z.number(),
  published_on: z.string(),
  elements: z.array(elementSchema),
  perspectives: z.array(perspectiveSchema),
  safeguards: z.array(safeguardSchema),
  panels: z.array(panelSchema),
  images: z.array(imageSchema),
  /** Addresses of sources that changed and are being checked again (DNM-13). */
  under_review: z.array(z.string()).nullish(),
});
export type PublishedConcept = z.infer<typeof conceptSchema>;

export function parsePublishedConcept(raw: unknown): PublishedConcept | null {
  const p = conceptSchema.safeParse(raw);
  return p.success ? p.data : null;
}

const withdrawnSchema = z.object({ code_name: z.string(), withdrawn_on: z.string() });
export type WithdrawnConcept = z.infer<typeof withdrawnSchema>;

export function parseWithdrawnConcept(raw: unknown): WithdrawnConcept | null {
  const p = withdrawnSchema.safeParse(raw);
  return p.success ? p.data : null;
}

const cardSchema = z.object({
  slug: z.string(),
  code_name: z.string(),
  premise: z.string(),
  image: imageSchema.nullish(),
});
export type ConceptCard = z.infer<typeof cardSchema>;

/** The list for the hub; a row that does not parse is left out. */
export function parseConceptCards(raw: unknown): ConceptCard[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((row) => {
    const p = cardSchema.safeParse(row);
    return p.success ? [p.data] : [];
  });
}

export const conceptPath = (slug: string): string => `/dreams-nightmares/concepts/${slug}`;

/** The address of an image on this site. The file itself is in a private store. */
export function imageSrc(image: PublishedImage): string {
  return `/dreams-nightmares/images/${IMAGE_PATH.exec(image.path)?.[1] ?? ""}`;
}

/** What a hypothetical element is projected from, in words. */
export function projectedFrom(e: PublishedElement, all: readonly PublishedElement[]): string | undefined {
  const names = all.filter((x) => e.basis.includes(x.id)).map((x) => x.body.replace(/\.$/, ""));
  return names.length > 0 ? names.join("; ") : undefined;
}

export const sourceUnderReview = (c: Pick<PublishedConcept, "under_review">, e: Pick<PublishedElement, "source_url">): boolean =>
  !!e.source_url && (c.under_review ?? []).includes(e.source_url);

/** A link only when the address is a web address. */
export const webUrl = (url: string | null | undefined): string | null => (url && /^https?:\/\//i.test(url) ? url : null);

/** The premise without its opening "FICTIONAL", where the label is already beside it. */
export const plainPremise = (premise: string): string => premise.replace(/^FICTIONAL[.:\s]*/, "");

export function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : cut.length)}…`;
}

/** The share card in words. It travels without its page, so it starts with the label. */
export const conceptCardAlt = (c: Pick<PublishedConcept, "code_name" | "premise">): string =>
  `${FICTION_LABEL}. ${c.code_name}. ${shorten(plainPremise(c.premise), 200)} Not a real device.`;

/** Sites keep a copy of a card by its address, so each published version has its own. */
export const conceptCardPath = (c: Pick<PublishedConcept, "slug" | "version_no">): string =>
  `${conceptPath(c.slug)}/card?v=${c.version_no}`;
