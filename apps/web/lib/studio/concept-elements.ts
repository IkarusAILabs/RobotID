import { z } from "zod";

/** The elements of a speculative concept (STU-09), as `studio_concept` returns them. */
const elementSchema = z.object({
  id: z.string(),
  type: z.string(),
  body: z.string(),
  tier: z.enum(["RTF", "RDC", "ED", "HE", "FIC"]),
  tier_code: z.string(),
  trl_band: z.string().nullish(),
  perspective: z.string().nullish(),
  target: z.boolean().default(false),
  snapshot_id: z.string().nullish(),
  quote: z.string().nullish(),
  source_title: z.string().nullish(),
  source_url: z.string().nullish(),
  publisher: z.string().nullish(),
  /** What a hypothetical element is projected from. */
  basis: z.array(z.string()).default([]),
});
export type ConceptElement = z.infer<typeof elementSchema>;

export const perspectiveSchema = z.object({
  perspective: z.string(),
  sections: z.record(z.string(), z.string()).default({}),
  companion: z.string().nullish(),
  who_benefits: z.string().nullish(),
  who_bears_risk: z.string().nullish(),
  content_note: z.string().nullish(),
});
export type ConceptPerspective = z.infer<typeof perspectiveSchema>;

export const safeguardSchema = z.object({
  id: z.string(),
  type: z.string(),
  response: z.string(),
  actor: z.string(),
  reference: z.string().nullish(),
  exists_today: z.boolean(),
});
export type ConceptSafeguard = z.infer<typeof safeguardSchema>;

export const panelSchema = z.object({
  id: z.string(),
  topic: z.string(),
  body: z.string(),
  would_need: z.string(),
  /** The elements it cites. */
  elements: z.array(z.string()).default([]),
});
export type ConceptPanel = z.infer<typeof panelSchema>;

const conceptSchema = z.object({
  id: z.string(),
  code_name: z.string(),
  premise: z.string(),
  hazard: z.string(),
  status: z.string(),
  gaps: z.array(z.object({ code: z.string(), element_id: z.string().nullish() })).default([]),
  elements: z.array(elementSchema).default([]),
  /** Absent until the database has the perspectives (the site can deploy first). */
  text_gaps: z.array(z.object({ perspective: z.string(), part: z.string() })).nullish(),
  perspectives: z.array(perspectiveSchema).default([]),
  safeguards: z.array(safeguardSchema).default([]),
  /** Absent until the database has the panels. */
  panels_missing: z.number().nullish(),
  panels: z.array(panelSchema).default([]),
});
export type ConceptDraft = z.infer<typeof conceptSchema>;

export function parseConceptDraft(raw: unknown): ConceptDraft | null {
  const p = conceptSchema.safeParse(raw);
  return p.success ? p.data : null;
}

/** Approved, and nothing written yet: only then can a prepared draft be imported (DNX-01). */
export const isEmptyDraft = (c: ConceptDraft): boolean =>
  c.status === "draft" && c.elements.length + c.perspectives.length + c.safeguards.length + c.panels.length === 0;

export const ELEMENT_TYPE_OPTIONS = [
  { value: "component", label: "Part of the machine" },
  { value: "capability_claim", label: "Something it can do" },
  { value: "scenario_element", label: "Part of the story" },
  { value: "safeguard_feature", label: "Safeguard" },
  { value: "panel_statement", label: "Statement for a science panel" },
] as const;

export const PERSPECTIVE_OPTIONS = [
  { value: "dream", label: "Dream" },
  { value: "nightmare", label: "Nightmare" },
  { value: "dual_use", label: "Dual use" },
] as const;

/**
 * Tier and readiness in one choice: only research-demonstrated elements have two bands
 * (packages/content-schema, CLASSIFICATION_TIERS; the database checks the pair).
 */
export const TIER_OPTIONS = [
  { value: "real_technology_foundation", label: "Real foundation: in use today" },
  { value: "research_demonstrated:trl_5_7", label: "Research-demonstrated: shown outside the lab (TRL 5–7)" },
  { value: "research_demonstrated:trl_3_4", label: "Research-demonstrated: shown in the lab (TRL 3–4)" },
  { value: "emerging_development", label: "Emerging: being developed or tested now" },
  { value: "hypothetical_extrapolation", label: "Hypothetical: projected from research or development" },
  { value: "fictional", label: "Fictional: invented for the concept" },
] as const;

/** The TIER_OPTIONS value of a saved element. */
export function tierChoice(e: Pick<ConceptElement, "tier_code" | "trl_band">): string {
  return e.tier_code === "research_demonstrated" ? `${e.tier_code}:${e.trl_band}` : e.tier_code;
}

export const optionLabel = (options: readonly { value: string; label: string }[], value: string): string =>
  options.find((o) => o.value === value)?.label ?? value;

const GAP_TEXT: Record<string, string> = {
  too_few_elements: "A concept needs at least six elements.",
  source_missing: "It needs a source, quoted word for word.",
  source_not_read_in_full: "Its source was not read in full. Record the source again after reading the page.",
  basis_missing: "Say which research or emerging element it is projected from.",
};
export const gapText = (code: string): string => GAP_TEXT[code] ?? code;

/** Only research and emerging developments can carry a projection. */
export const canBeBasis = (e: Pick<ConceptElement, "tier">): boolean => e.tier === "RDC" || e.tier === "ED";

export interface ElementInput {
  type: string;
  body: string;
  tier: string;
  perspective: string;
  target: boolean;
  snapshotId: string;
  quote: string;
  basis: string[];
}

export type ElementErrors = Partial<Record<"type" | "body" | "tier" | "target" | "source" | "quote" | "basis", string>>;

/** The form's own checks, with the database's rules; `fields` is what `studio_save_concept_element` takes. */
export function checkElement(input: ElementInput) {
  const errors: ElementErrors = {};
  const [tierCode = "", band = ""] = input.tier.split(":");
  if (!ELEMENT_TYPE_OPTIONS.some((o) => o.value === input.type)) errors.type = "Choose what this element is.";
  if (input.body.length < 5 || input.body.length > 1000) errors.body = "Describe the element in 5 to 1,000 characters.";
  if (!TIER_OPTIONS.some((o) => o.value === input.tier)) errors.tier = "Choose how real it is.";
  else if (tierCode === "fictional" && (input.snapshotId || input.quote)) {
    errors.source = "A fictional element has no source. Clear the source and the quote, or choose another tier.";
  } else if (input.snapshotId && !input.quote) errors.quote = "Paste the sentence from the source, word for word.";
  else if (input.quote && !input.snapshotId) errors.source = "Choose the source the quote is from.";
  if (input.target && tierCode !== "emerging_development") errors.target = "Only an emerging development can be a maker’s target.";
  if (input.basis.length > 0 && tierCode !== "hypothetical_extrapolation") {
    errors.basis = "Only a hypothetical element is projected from others.";
  }
  return {
    errors,
    fields: {
      type: input.type,
      body: input.body,
      tier_code: tierCode,
      trl_band: band,
      perspective: input.perspective,
      target: input.target,
      snapshot_id: input.snapshotId,
      quote: input.quote,
      basis: input.basis,
    },
  };
}
