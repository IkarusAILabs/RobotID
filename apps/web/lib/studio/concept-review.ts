import { z } from "zod";
import type { FieldErrors } from "../auth/form-state";

/** The review of a finished concept (STU-09), as `studio_concept_review` returns it. */
const reviewSchema = z.object({
  id: z.string(),
  code_name: z.string(),
  status: z.string(),
  hazard: z.string(),
  /** Identifies everything the reviewer read. */
  version: z.string(),
  /** How many parts the texts still miss. */
  missing: z.number(),
  contributor: z.boolean(),
  /** The caller already reviewed this version. */
  reviewed_before: z.boolean(),
  can_policy: z.boolean(),
  is_senior: z.boolean(),
  requires_external: z.boolean(),
  /** Absent until the database can publish concepts (the site can deploy first). */
  slug: z.string().default(""),
  /** What is on the site now, whatever the working copy's status. */
  published_version: z.number().nullish(),
  published_on: z.string().nullish(),
  /** How many versions were ever published. */
  versions: z.number().default(0),
  /** Changes in the evidence behind it, open ones first (DNM-13). Absent until the database has them. */
  evidence: z
    .array(
      z.object({
        id: z.string(),
        source_title: z.string(),
        source_url: z.string(),
        raised_on: z.string(),
        resolved_on: z.string().nullish(),
        note: z.string().nullish(),
        /** The retired claim about a robot; without one, a quote is not in the newest copy of the source. */
        claim: z.object({ robot: z.string(), value: z.string().nullish(), reason: z.string().nullish() }).nullish(),
        elements: z.array(z.object({ body: z.string(), quote: z.string() })).default([]),
      }),
    )
    .default([]),
  reviews: z
    .array(
      z.object({
        id: z.string(),
        stage: z.string(),
        decision: z.string(),
        notes: z.string().nullish(),
        decided_on: z.string(),
        by_me: z.boolean().default(false),
        current: z.boolean().default(false),
        name: z.string().nullish(),
        role: z.string().nullish(),
        document: z.string().nullish(),
      }),
    )
    .default([]),
});
export type ConceptReview = z.infer<typeof reviewSchema>;

export const openEvidence = (r: Pick<ConceptReview, "evidence">) => r.evidence.filter((e) => !e.resolved_on);

export function parseConceptReview(raw: unknown): ConceptReview | null {
  const p = reviewSchema.safeParse(raw);
  return p.success ? p.data : null;
}

/** The written uplift test. The keys are those `studio_review_concept` asks for. */
export const UPLIFT_QUESTIONS = [
  { key: "uplift", text: "Does any text, image or link help someone do harm beyond what is widely and easily available?" },
  { key: "figures", text: "Does a fictional element give a figure, a configuration or a method that would mean something for a real device?" },
  { key: "image", text: "Does an image show a compartment, an attachment, a setting or a motion that suggests harmful use?" },
  { key: "method", text: "Does the Nightmare or Dual use text say how, rather than that?" },
  { key: "brief", text: "Would it read as a design brief without the fiction label?" },
] as const;

export const ANSWER_OPTIONS = [
  { value: "no", label: "No" },
  { value: "yes", label: "Yes" },
  { value: "unsure", label: "Unsure" },
] as const;

export type ReviewStage = "editorial_review" | "policy_review" | "second_approval";
export const isReviewStage = (v: string): v is ReviewStage =>
  v === "editorial_review" || v === "policy_review" || v === "second_approval";

export interface NextStep {
  /** What this person can do now; null when they wait for someone else. */
  action: "submit" | "review" | "external" | "publish" | null;
  text: string;
}

/** Whose turn it is, for the person reading the page. The database checks the same rules. */
export function nextStep(r: ConceptReview): NextStep {
  const someoneElse = "You wrote or submitted a part of it, so someone else must do this.";
  switch (r.status) {
    case "draft":
      return r.missing > 0
        ? { action: null, text: `It cannot be submitted yet: ${r.missing} ${r.missing === 1 ? "part is" : "parts are"} missing.` }
        : { action: "submit", text: "Every part is there. Submit it for review. Its texts cannot change during the review." };
    case "editorial_review":
      return r.contributor
        ? { action: null, text: `It waits for the editorial review. ${someoneElse}` }
        : { action: "review", text: "Read every part, then record the editorial review." };
    case "policy_review":
      if (r.contributor) return { action: null, text: `It waits for the policy review. ${someoneElse}` };
      return r.can_policy
        ? { action: "review", text: "Read every part, then answer the uplift test and record the policy review." }
        : { action: null, text: "It waits for someone with the policy review capability." };
    case "second_approval":
      if (r.contributor) return { action: null, text: `It waits for the second approval. ${someoneElse}` };
      if (!r.is_senior) return { action: null, text: "It waits for the second approval by a senior editor." };
      return r.reviewed_before
        ? { action: null, text: "It waits for the second approval. You already reviewed this version, so another senior editor must give it." }
        : { action: "review", text: "Read every part, then give or refuse the second approval." };
    case "external_review":
      if (r.contributor) return { action: null, text: `It waits for the external review. ${someoneElse}` };
      return r.is_senior
        ? { action: "external", text: "Someone outside the team must review it. Record their signed review here." }
        : { action: null, text: "It waits for a senior editor to record the signed external review." };
    case "approved":
      if (openEvidence(r).length > 0) {
        return { action: null, text: "Every review is done, but the evidence behind it changed since. Check that first: see below." };
      }
      return r.is_senior
        ? { action: "publish", text: "Every review is done. Publishing makes it public at once." }
        : { action: null, text: "Every review is done. It waits for a senior editor to publish it." };
    case "published":
      return {
        action: null,
        text: "It is on the site. To change it, take it back to draft: readers keep seeing this version until the next one is published.",
      };
    case "due_for_review":
      return {
        action: null,
        text: "It is on the site, but the evidence behind it changed. Check each change below: say why the concept still holds, or take it back to draft.",
      };
    case "withdrawn":
      return { action: null, text: "It is not on the site. Take it back to draft to work on it again." };
    default:
      return { action: null, text: "It is not in review." };
  }
}

/** Reads the review form. Field ids: `review-<name>`. */
export function checkConceptReview(stage: ReviewStage, read: (name: string) => string) {
  const errors: FieldErrors = {};
  const decision = read("decision");
  const notes = read("notes");
  const confirmed = read("confirmed") === "yes";
  const answers: Record<string, string> =
    stage === "policy_review" ? Object.fromEntries(UPLIFT_QUESTIONS.map((q) => [q.key, read(`answer-${q.key}`)])) : {};
  for (const [key, answer] of Object.entries(answers)) {
    if (!ANSWER_OPTIONS.some((o) => o.value === answer)) errors[`review-${key}`] = "Answer every question of the uplift test.";
  }
  const doubt = Object.values(answers).some((a) => a === "yes" || a === "unsure");
  if (decision !== "pass" && decision !== "return") errors["review-decision"] = "Choose a decision.";
  else if (decision === "pass" && doubt) {
    errors["review-decision"] = "A “Yes” or “Unsure” sends the concept back to draft. Choose that, or change the answer.";
  } else if (decision === "pass" && !confirmed) errors["review-confirmed"] = "Confirm that you read every part.";
  if (notes.length > 2000) errors["review-notes"] = "Use at most 2,000 characters.";
  else if (notes.length < 10 && (decision === "return" || stage === "policy_review")) {
    errors["review-notes"] = "Say why, in 10 to 2,000 characters.";
  }
  return { errors, fields: { stage, decision, notes, confirmed, answers } };
}
