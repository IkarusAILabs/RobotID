import type { StaffGrant } from "../auth/staff";
import type { StudioEntity } from "./parse";

/*
 * What a profile's page should say about its state: where it is, whose turn it is and what comes
 * next. This only mirrors the database rules (editorial.transition_status, record_review and
 * publish_entity) so that the page shows the step that will work; the database still decides.
 */

type Entity = Pick<
  StudioEntity["entity"],
  | "kind"
  | "status"
  | "created_by_me"
  | "maturity_label_code"
  | "non_affiliation_name"
  | "deployment_status_code"
  | "live_version_no"
>;
type Claim = Pick<StudioEntity["claims"][number], "id" | "property" | "status" | "rank" | "written_by_me"> & {
  references: readonly { verified?: boolean | null | undefined }[];
};
type Review = Pick<StudioEntity["reviews"][number], "stage" | "decision" | "by_me" | "current">;

export interface WorkflowData {
  entity: Entity;
  claims: readonly Claim[];
  gate: StudioEntity["gate"];
  submitted_by_me: boolean;
  reviews: readonly Review[];
}

// ---------------------------------------------------------------------------
// The steps
// ---------------------------------------------------------------------------

export interface WorkflowStep {
  code: string;
  label: string;
  state: "done" | "current" | "upcoming";
}

/** The steps this profile goes through; sensitive ones have more. Empty for other states. */
export function workflowSteps(status: string, gate: Pick<WorkflowData["gate"], "requires_policy" | "requires_second">): WorkflowStep[] {
  const steps = [
    { code: "draft", label: "Draft" },
    { code: "editorial_review", label: "Editorial review" },
    ...(gate.requires_policy || status === "policy_review" ? [{ code: "policy_review", label: "Policy review" }] : []),
    ...(gate.requires_second || status === "second_approval" ? [{ code: "second_approval", label: "Second approval" }] : []),
    { code: "approved", label: "Approved" },
    { code: "published", label: "Published" },
  ];
  const at = steps.findIndex((s) => s.code === status);
  if (at < 0) return [];
  return steps.map((s, i) => ({ ...s, state: i < at ? "done" : i === at ? "current" : "upcoming" }));
}

// ---------------------------------------------------------------------------
// Claims
// ---------------------------------------------------------------------------

const isPending = (c: Pick<Claim, "status" | "rank">) =>
  (c.status === "proposed" || c.status === "in_review") && c.rank !== "deprecated";

export interface ClaimCounts {
  /** In this version: everything except retired and rejected claims. */
  included: number;
  approved: number;
  pending: number;
  /** Waiting, with a checked quote, and written by someone else. */
  forMe: number;
  /** Waiting without a checked quote: nobody can approve these yet. */
  withoutQuote: number;
  rejected: number;
  retired: number;
}

export function claimCounts(claims: readonly Claim[]): ClaimCounts {
  const pending = claims.filter(isPending);
  const quoted = (c: Claim) => c.references.some((r) => r.verified === true);
  const approved = claims.filter((c) => (c.status === "approved" || c.status === "published") && c.rank !== "deprecated").length;
  return {
    included: approved + pending.length,
    approved,
    pending: pending.length,
    forMe: pending.filter((c) => c.written_by_me !== true && quoted(c)).length,
    withoutQuote: pending.filter((c) => !quoted(c)).length,
    rejected: claims.filter((c) => c.status === "rejected").length,
    retired: claims.filter((c) => c.status === "published" && c.rank === "deprecated").length,
  };
}

/** Claims in the order they need attention: yours to review, other waiting ones, rejected, then the rest. */
export function claimsByAttention<T extends Pick<Claim, "status" | "rank" | "written_by_me">>(claims: readonly T[]): T[] {
  const rank = (c: T) => (isPending(c) ? (c.written_by_me === true ? 1 : 0) : c.status === "rejected" ? 2 : 3);
  return claims
    .map((claim, i) => ({ claim, i }))
    .sort((a, b) => rank(a.claim) - rank(b.claim) || a.i - b.i)
    .map((x) => x.claim);
}

// ---------------------------------------------------------------------------
// Submitting
// ---------------------------------------------------------------------------

export interface SubmitCheck {
  /** The database's code for the same check (see CHECK_FAILURE_MESSAGES). */
  code: string;
  label: string;
  ok: boolean;
}

/** The automated checks the page can already answer, so an editor need not submit to find out. */
export function submitChecks(data: Pick<WorkflowData, "entity" | "claims">): SubmitCheck[] {
  const counts = claimCounts(data.claims);
  const checks: SubmitCheck[] = [
    { code: "no_approved_claims", label: "At least one claim is approved", ok: counts.approved > 0 },
    { code: "claims_pending_review", label: "Every claim has been reviewed", ok: counts.pending === 0 },
  ];
  if (data.entity.kind === "robot" || data.entity.kind === "model") {
    checks.push(
      { code: "maturity_label_missing", label: "It has a maturity label", ok: Boolean(data.entity.maturity_label_code) },
      {
        code: "non_affiliation_name_missing",
        label: "The non-affiliation notice names the maker",
        ok: Boolean(data.entity.non_affiliation_name?.trim()),
      },
    );
  }
  return checks;
}

/** Problems from the last submission that `submitChecks` does not cover, so none is hidden. */
export function otherFailures(lastFailures: readonly string[], checks: readonly SubmitCheck[]): string[] {
  const known = new Set(checks.map((c) => c.code));
  return lastFailures.filter((f) => !known.has(f));
}

// ---------------------------------------------------------------------------
// Whose turn it is
// ---------------------------------------------------------------------------

export type StepCode =
  | "add_claims"
  | "review_claims"
  | "add_quotes"
  | "wait_claims"
  | "fix_details"
  | "submit"
  | "wait_editorial"
  | "editorial"
  | "wait_policy"
  | "policy"
  | "wait_second"
  | "external"
  | "wait_external"
  | "external_failed"
  | "second"
  | "advance"
  | "changed"
  | "finish_model"
  | "wait_publish"
  | "publish"
  | "live"
  | "withdrawn"
  | "unknown";

export interface NextStep {
  code: StepCode;
  /** "you": this person can do it now. "other": someone else must. "none": nothing to do. */
  turn: "you" | "other" | "none";
  title: string;
  body: string;
}

const claimsWord = (n: number) => `${n} ${n === 1 ? "claim" : "claims"}`;

/**
 * A change after a review cancels it. In editorial review it is simply reviewed again; later the
 * profile has to go back to draft, because its status alone would still look right.
 */
export function changedSinceReview(data: Pick<WorkflowData, "entity" | "claims" | "gate">): boolean {
  const { status } = data.entity;
  if (!["policy_review", "second_approval", "approved"].includes(status)) return false;
  const g = data.gate;
  if (!g.editorial_ok || claimCounts(data.claims).pending > 0) return true;
  if (status === "policy_review") return false;
  if (g.requires_policy && !g.policy_ok) return true;
  return status === "approved" && g.requires_second && !g.second_ok;
}

/** An outside reviewer's signed review of this version is needed and not recorded (STU-14). */
const externalMissing = (g: WorkflowData["gate"]) => g.requires_external && !g.external_ok;

/** Every review inside the team is done, and only the external one is missing. */
export function waitsForExternal(data: Pick<WorkflowData, "entity" | "claims" | "gate">): boolean {
  const g = data.gate;
  if (!externalMissing(g) || changedSinceReview(data) || claimCounts(data.claims).pending > 0) return false;
  switch (data.entity.status) {
    case "editorial_review":
      return g.editorial_ok && !g.requires_policy;
    case "policy_review":
      return g.policy_ok && !g.requires_second;
    case "second_approval":
      return g.second_ok;
    default:
      return data.entity.status === "approved";
  }
}

/** Where an accepted review takes the profile, or null while something is still missing. */
export function nextTransition(data: Pick<WorkflowData, "entity" | "claims" | "gate">): string | null {
  const g = data.gate;
  if (changedSinceReview(data) || claimCounts(data.claims).pending > 0 || waitsForExternal(data)) return null;
  switch (data.entity.status) {
    case "editorial_review":
      return g.editorial_ok ? (g.requires_policy ? "policy_review" : "approved") : null;
    case "policy_review":
      return g.policy_ok ? (g.requires_second ? "second_approval" : "approved") : null;
    case "second_approval":
      return g.second_ok ? "approved" : null;
    default:
      return null;
  }
}

/** Whether a stage of the current version already has a passing review. */
export function stagePassed(reviews: readonly Review[], stage: string): boolean {
  return reviews.some((r) => r.stage === stage && r.decision === "pass" && r.current === true);
}

export function nextStep(
  data: WorkflowData,
  grants: readonly StaffGrant[],
  /** Whether an unfinished 3D model stops publishing (see model-blockers.ts). */
  modelBlocks = false,
): NextStep {
  const { entity: e, gate: g } = data;
  const counts = claimCounts(data.claims);
  const author = e.created_by_me === true;
  const senior = grants.some((x) => x.role === "senior_editor");
  const policyReviewer = grants.some((x) => x.capabilities.includes("policy_review"));

  if (e.status === "withdrawn") {
    return { code: "withdrawn", turn: "none", title: "Withdrawn", body: "This profile is no longer on the public site and cannot be changed." };
  }
  if (e.status === "published") {
    return { code: "live", turn: "none", title: "Live on the public site", body: "Nothing to do. To change anything, start an update below." };
  }

  if (e.status === "draft") {
    if (counts.included === 0) {
      return { code: "add_claims", turn: "you", title: "Add the first claim", body: "Record the source you read, then add a claim that quotes it." };
    }
    if (counts.forMe > 0) {
      return {
        code: "review_claims",
        turn: "you",
        title: `Review ${claimsWord(counts.forMe)}`,
        body: "Open the source, compare each quote and value with it, then approve or reject the claim.",
      };
    }
    if (counts.withoutQuote > 0) {
      return {
        code: "add_quotes",
        turn: "you",
        title: `Add a quote to ${claimsWord(counts.withoutQuote)}`,
        body: "A claim can be approved only when a word-for-word quote from a source supports it.",
      };
    }
    if (counts.pending > 0) {
      return {
        code: "wait_claims",
        turn: "other",
        title: `Another editor must review ${claimsWord(counts.pending)}`,
        body: "You wrote or last edited them, so you cannot approve them yourself.",
      };
    }
    if (submitChecks(data).some((c) => !c.ok)) {
      return { code: "fix_details", turn: "you", title: "Finish what is missing", body: "The list below shows what the profile still needs." };
    }
    return {
      code: "submit",
      turn: "you",
      title: "Submit for review",
      body: "Every claim is reviewed. Whoever submits, and whoever created the profile, cannot do the editorial review.",
    };
  }

  if (changedSinceReview(data)) {
    return {
      code: "changed",
      turn: "you",
      title: "Return it to draft: it changed after it was reviewed",
      body: "The profile or its content-policy flags changed, so the reviews it has are not enough. Return it to draft, then submit it again.",
    };
  }
  if (["editorial_review", "policy_review", "second_approval", "approved"].includes(e.status) && g.requires_external && g.external_failed) {
    return {
      code: "external_failed",
      turn: "you",
      title: "Return it to draft: the external review did not pass",
      body: "That result stands for this version. Return it to draft and change what the reviewer found before it is submitted again.",
    };
  }
  if (waitsForExternal(data)) {
    const body = "The reviews inside the team are done. This profile also needs a signed review from someone outside it.";
    const mayRecord = grants.some((x) => x.role === "senior_editor" || x.role === "admin");
    return mayRecord && !author && !data.submitted_by_me
      ? { code: "external", turn: "you", title: "Record the external review", body: `${body} Record it here once you have it.` }
      : {
          code: "wait_external",
          turn: "other",
          title: "A senior editor must record the external review",
          body: `${body} A senior editor who did not write or submit the profile records it.`,
        };
  }
  if (nextTransition(data)) {
    return { code: "advance", turn: "you", title: "Move it to the next step", body: "The current version has the review it needed." };
  }

  if (e.status === "editorial_review") {
    if (counts.forMe > 0) {
      return {
        code: "review_claims",
        turn: "you",
        title: `Review ${claimsWord(counts.forMe)} first`,
        body: "Claims were added or changed after the profile was submitted. The editorial review comes after them.",
      };
    }
    if (counts.pending > 0) {
      return {
        code: "wait_claims",
        turn: "other",
        title: `${claimsWord(counts.pending)} must be reviewed first`,
        body: "Claims were added or changed after the profile was submitted. Each needs a quote and another editor's approval.",
      };
    }
    return author || data.submitted_by_me
      ? {
          code: "wait_editorial",
          turn: "other",
          title: "Another editor must review it",
          body: "You wrote or submitted this profile, so another editor must review it.",
        }
      : {
          code: "editorial",
          turn: "you",
          title: "Do the editorial review",
          body: "Read the profile as a whole. If you accept it, it moves to its next step at once.",
        };
  }

  if (e.status === "policy_review") {
    const body = "This profile is flagged as sensitive, so it must pass the policy review and the uplift test.";
    return policyReviewer && !author
      ? { code: "policy", turn: "you", title: "Do the policy review and the uplift test", body: `${body} When both pass, it moves on at once.` }
      : {
          code: "wait_policy",
          turn: "other",
          title: "A policy reviewer must review it",
          body: author && policyReviewer ? `${body} You wrote it, so someone else must do this.` : body,
        };
  }

  if (e.status === "second_approval") {
    const reviewed = data.reviews.some(
      (r) => r.by_me === true && r.current === true && ["editorial", "policy", "uplift_test"].includes(r.stage),
    );
    return senior && !author && !reviewed
      ? { code: "second", turn: "you", title: "Give the second approval", body: "Check that the earlier reviews are complete and make sense." }
      : {
          code: "wait_second",
          turn: "other",
          title: "Another senior editor must give the second approval",
          body: "It must be a senior editor who has not written or reviewed this version.",
        };
  }

  if (e.status === "approved") {
    if (modelBlocks) {
      return {
        code: "finish_model",
        turn: "you",
        title: "Finish or drop its 3D model first",
        body: "The profile itself is approved, but it cannot be published while a 3D model attached to it is unfinished.",
      };
    }
    return g.requires_second && !senior
      ? { code: "wait_publish", turn: "other", title: "A senior editor must publish it", body: "It needed a second approval, so only a senior editor can publish it." }
      : {
          code: "publish",
          turn: "you",
          title: `Publish version ${(e.live_version_no ?? 0) + 1}`,
          body: "Publishing creates a permanent, numbered version that readers see at once.",
        };
  }

  return { code: "unknown", turn: "none", title: "No step is available here", body: "Ask an admin what this status means." };
}

// ---------------------------------------------------------------------------
// Worth checking: gaps that do not block publishing
// ---------------------------------------------------------------------------

const AVAILABILITY_PROPERTIES = /^(deployment|price|availability)/;

export function worthChecking(
  data: Pick<WorkflowData, "entity" | "claims">,
  extra: { inCategory: boolean; capabilityLinks: Readonly<Record<string, unknown>> },
): string[] {
  if (data.entity.kind !== "robot") return [];
  const claims = data.claims.filter((c) => c.rank !== "deprecated" && c.status !== "rejected" && c.status !== "superseded");
  const out: string[] = [];
  const status = data.entity.deployment_status_code;
  if (
    (status === "commercially_available" || status === "operational") &&
    !claims.some((c) => AVAILABILITY_PROPERTIES.test(c.property))
  ) {
    out.push(
      `The deployment status is “${status === "operational" ? "Operational" : "Commercially available"}”, but no claim here says where it is used or that it is sold. Check that a source shows it; if none does, use “Status unclear”.`,
    );
  }
  if (!extra.inCategory) out.push("It is in no category, so readers browsing a category won’t find it.");
  const unlinked = claims.filter((c) => c.property === "capability" && !extra.capabilityLinks[c.id]).length;
  if (unlinked > 0) out.push(`${claimsWord(unlinked)} about a capability ${unlinked === 1 ? "has" : "have"} no capability class, so the Connections page leaves ${unlinked === 1 ? "it" : "them"} out.`);
  if (!claims.some((c) => c.property === "software")) out.push("No claim describes its software stack.");
  return out;
}

// ---------------------------------------------------------------------------
// The list of profiles
// ---------------------------------------------------------------------------

export interface ProfileRow {
  id: string;
  canonical_name: string;
  status: string;
  claim_count: number;
  pending_claims: number;
}

const IN_REVIEW = ["editorial_review", "policy_review", "second_approval"];

export const needsReview = (r: Pick<ProfileRow, "status" | "pending_claims">): boolean =>
  IN_REVIEW.includes(r.status) || (r.status === "draft" && r.pending_claims > 0);

export const PROFILE_FILTERS: readonly { code: string; label: string; test: (r: ProfileRow) => boolean }[] = [
  { code: "all", label: "All", test: () => true },
  { code: "review", label: "Needs review", test: needsReview },
  { code: "approved", label: "Ready to publish", test: (r: ProfileRow) => r.status === "approved" },
  { code: "draft", label: "Drafts", test: (r: ProfileRow) => r.status === "draft" },
  { code: "published", label: "Published", test: (r: ProfileRow) => r.status === "published" },
  { code: "withdrawn", label: "Withdrawn", test: (r: ProfileRow) => r.status === "withdrawn" },
];

/** What a profile in the list is waiting for. */
export function rowNextStep(r: ProfileRow): string {
  switch (r.status) {
    case "draft":
      if (r.pending_claims > 0) return `Review ${claimsWord(r.pending_claims)}`;
      return r.claim_count === 0 ? "Add claims" : "Submit for review";
    case "editorial_review":
      return r.pending_claims > 0 ? `Review ${claimsWord(r.pending_claims)}` : "Editorial review";
    case "policy_review":
      return "Policy review";
    case "second_approval":
      return "Second approval";
    case "approved":
      return "Publish";
    default:
      return "Nothing to do";
  }
}

/** The next profile that needs a review, by name after this one and round again, so none is skipped. */
export function nextToReview(
  rows: readonly ProfileRow[],
  current: { id: string; name: string },
): { next: ProfileRow; count: number } | null {
  const waiting = rows
    .filter((r) => r.id !== current.id && needsReview(r))
    .sort((a, b) => a.canonical_name.localeCompare(b.canonical_name, "en"));
  const next = waiting.find((r) => r.canonical_name.localeCompare(current.name, "en") > 0) ?? waiting[0];
  return next ? { next, count: waiting.length } : null;
}

// ---------------------------------------------------------------------------
// After an action
// ---------------------------------------------------------------------------

/** Results of work on one claim: the page returns to the claims, not to the top. */
export const CLAIM_RESULTS: ReadonlySet<string> = new Set([
  "claim-added",
  "claim-deleted",
  "claim-approved",
  "claim-rejected",
  "claim-retired",
  "claim-kept",
  "claim-reverified",
  "claim-disputed",
  "claim-undisputed",
  "capability-linked",
  "quote-added",
]);
