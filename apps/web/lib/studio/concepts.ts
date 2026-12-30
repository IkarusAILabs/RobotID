import { z } from "zod";

/** Proposals for speculative concepts (STU-08), as `studio_concepts` returns them. */
const conceptSchema = z.object({
  id: z.string(),
  code_name: z.string(),
  premise: z.string(),
  rationale: z.string(),
  hazard: z.string(),
  status: z.string(),
  proposed_on: z.string(),
  /** The caller proposed it or last changed it, so someone else must decide. */
  mine: z.boolean(),
  /** Changes in its evidence that nobody checked yet (DNM-13). */
  evidence_open: z.number().default(0),
  /** Images that nobody reviewed yet (STU-10). */
  images_waiting: z.number().default(0),
  /** Identifies the text a decision is about. */
  version: z.string(),
  decisions: z
    .array(z.object({ id: z.string(), decision: z.string(), notes: z.string().nullish(), decided_on: z.string(), by_me: z.boolean().nullish() }))
    .default([]),
});
export type Concept = z.infer<typeof conceptSchema>;

const listSchema = z.object({ can_decide: z.boolean(), concepts: z.array(z.unknown()) });

/** null when the list could not be read; a row that does not parse is left out. */
export function parseConcepts(raw: unknown): { canDecide: boolean; concepts: Concept[] } | null {
  const list = listSchema.safeParse(raw);
  if (!list.success) return null;
  return {
    canDecide: list.data.can_decide,
    concepts: list.data.concepts.flatMap((c) => {
      const p = conceptSchema.safeParse(c);
      return p.success ? [p.data] : [];
    }),
  };
}

/** Database codes (`content.hazard_sensitivity`); the wording is the Studio's. */
export const HAZARD_OPTIONS = [
  { value: "standard", label: "Standard" },
  { value: "elevated", label: "Elevated: it touches on harm to people" },
  { value: "high", label: "High: misuse or security is central to it" },
] as const;

export const isHazard = (v: string): boolean => HAZARD_OPTIONS.some((h) => h.value === v);

export const IN_REVIEW: readonly string[] = ["editorial_review", "policy_review", "second_approval", "external_review"];

export const CONCEPT_STATUS_LABELS: Record<string, string> = {
  proposal: "Waiting for the editorial lead",
  rejected: "Rejected",
  draft: "Approved for drafting",
  editorial_review: "In editorial review",
  policy_review: "In policy review",
  second_approval: "Waiting for the second approval",
  external_review: "Waiting for the external review",
  approved: "Approved",
  published: "Published",
  due_for_review: "Due for review",
  withdrawn: "Withdrawn",
};

const MAX_WORDS = 150;

/** What the form holds, checked with the database's own limits; errors are keyed by field name. */
export function checkProposal(fields: { code_name: string; premise: string; hazard: string; rationale: string }): {
  fields: { code_name: string; premise: string; hazard: string; rationale: string };
  errors: Partial<Record<"code_name" | "premise" | "hazard" | "rationale", string>>;
} {
  const code_name = fields.code_name.trim().replace(/\s+/g, " ").toUpperCase();
  const typed = fields.premise.trim();
  // Every premise says it is fiction, whoever wrote it.
  const premise = typed === "" || /^FICTIONAL\b/.test(typed) ? typed : `FICTIONAL. ${typed}`;
  const rationale = fields.rationale.trim();
  const words = premise === "" ? 0 : premise.split(/\s+/).length;
  const errors: ReturnType<typeof checkProposal>["errors"] = {};
  if (!/^[A-Z0-9][A-Z0-9 -]{1,58}[A-Z0-9]$/.test(code_name)) {
    errors.code_name = "Give a code name of 3 to 60 letters, numbers, spaces or hyphens.";
  }
  if (words < 5) errors.premise = "Describe the idea in a sentence or more.";
  else if (words > MAX_WORDS || premise.length > 2000) errors.premise = `Use at most ${MAX_WORDS} words. This has ${words}.`;
  if (!isHazard(fields.hazard)) errors.hazard = "Choose how sensitive it is.";
  if (rationale.length < 10 || rationale.length > 1000) errors.rationale = "Say why, in 10 to 1,000 characters.";
  return { fields: { code_name, premise, hazard: fields.hazard, rationale }, errors };
}
