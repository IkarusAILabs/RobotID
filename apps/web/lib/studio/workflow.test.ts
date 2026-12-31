import { describe, expect, it } from "vitest";
import type { StaffGrant } from "../auth/staff";
import {
  changedSinceReview,
  claimCounts,
  claimsByAttention,
  needsReview,
  nextStep,
  nextToReview,
  nextTransition,
  otherFailures,
  rowNextStep,
  submitChecks,
  waitsForExternal,
  workflowSteps,
  worthChecking,
  type ProfileRow,
  type WorkflowData,
} from "./workflow";

type Claim = WorkflowData["claims"][number];

const claim = (id: string, over: Partial<Claim> = {}): Claim => ({
  id,
  property: "payload_kg",
  status: "approved",
  rank: "normal",
  written_by_me: false,
  references: [{ verified: true }],
  ...over,
});

const gate = (over: Partial<WorkflowData["gate"]> = {}): WorkflowData["gate"] => ({
  submitted_by: null,
  requires_policy: false,
  requires_second: false,
  editorial_ok: false,
  policy_ok: false,
  second_ok: false,
  requires_external: false,
  external_ok: false,
  external_failed: false,
  external_reviews: [],
  disputed_claims: [],
  policy_flags: [],
  ...over,
});

const data = (status: string, over: Partial<Omit<WorkflowData, "entity">> & { entity?: Partial<WorkflowData["entity"]> } = {}): WorkflowData => ({
  claims: [claim("a")],
  gate: gate(),
  submitted_by_me: false,
  reviews: [],
  ...over,
  entity: {
    kind: "robot",
    status,
    created_by_me: false,
    maturity_label_code: "existing",
    non_affiliation_name: "Maker",
    deployment_status_code: "commercially_available",
    live_version_no: null,
    ...over.entity,
  },
});

const EDITOR: StaffGrant[] = [{ role: "editor", capabilities: [] }];
const SENIOR: StaffGrant[] = [{ role: "senior_editor", capabilities: [] }];
const POLICY: StaffGrant[] = [{ role: "editor", capabilities: ["policy_review"] }];
const ADMIN: StaffGrant[] = [{ role: "admin", capabilities: [] }];
const SENSITIVE = { requires_policy: true, requires_second: true };

describe("workflowSteps", () => {
  it("shows the extra steps only for a sensitive profile, and one current step", () => {
    expect(workflowSteps("draft", gate()).map((s) => s.code)).toEqual(["draft", "editorial_review", "approved", "published"]);
    const steps = workflowSteps("policy_review", gate(SENSITIVE));
    expect(steps.map((s) => s.state)).toEqual(["done", "done", "current", "upcoming", "upcoming", "upcoming"]);
    expect(workflowSteps("withdrawn", gate())).toEqual([]);
  });
});

describe("claims", () => {
  const claims = [
    claim("approved"),
    claim("mine", { status: "proposed", written_by_me: true }),
    claim("rejected", { status: "rejected" }),
    claim("bare", { status: "proposed", references: [] }),
    claim("yours", { status: "proposed" }),
    claim("retired", { status: "published", rank: "deprecated" }),
  ];

  it("counts what waits, and for whom", () => {
    expect(claimCounts(claims)).toEqual({
      included: 4,
      approved: 1,
      pending: 3,
      forMe: 1,
      withoutQuote: 1,
      rejected: 1,
      retired: 1,
    });
  });

  it("puts the claims this person can act on first and keeps the order otherwise", () => {
    expect(claimsByAttention(claims).map((c) => c.id)).toEqual(["bare", "yours", "mine", "rejected", "approved", "retired"]);
  });
});

describe("nextStep in draft", () => {
  it("goes from claims to quotes to review to submitting", () => {
    const step = (d: WorkflowData) => nextStep(d, EDITOR).code;
    expect(step(data("draft", { claims: [] }))).toBe("add_claims");
    expect(step(data("draft", { claims: [claim("a", { status: "proposed", references: [], written_by_me: true })] }))).toBe("add_quotes");
    expect(step(data("draft", { claims: [claim("a", { status: "proposed" })] }))).toBe("review_claims");
    expect(step(data("draft", { claims: [claim("a", { status: "proposed", written_by_me: true })] }))).toBe("wait_claims");
    expect(step(data("draft", { entity: { maturity_label_code: null } }))).toBe("fix_details");
    expect(step(data("draft"))).toBe("submit");
  });

  it("does not ask an organisation for a maturity label", () => {
    expect(submitChecks(data("draft", { entity: { kind: "organisation", maturity_label_code: null } })).every((c) => c.ok)).toBe(true);
  });

  it("keeps only the earlier failures the list does not already cover", () => {
    expect(otherFailures(["claims_pending_review", "autonomy_without_evidence"], submitChecks(data("draft")))).toEqual([
      "autonomy_without_evidence",
    ]);
  });
});

describe("nextStep in review", () => {
  it("never offers a review to the author or the submitter", () => {
    expect(nextStep(data("editorial_review"), EDITOR).code).toBe("editorial");
    expect(nextStep(data("editorial_review", { entity: { created_by_me: true } }), EDITOR).turn).toBe("other");
    expect(nextStep(data("editorial_review", { submitted_by_me: true }), EDITOR).turn).toBe("other");
  });

  it("puts claims changed after submission before the editorial review", () => {
    expect(nextStep(data("editorial_review", { claims: [claim("a"), claim("b", { status: "proposed" })] }), EDITOR).code).toBe("review_claims");
  });

  it("offers the policy review only with the capability", () => {
    const d = data("policy_review", { gate: gate({ ...SENSITIVE, editorial_ok: true }) });
    expect(nextStep(d, POLICY).code).toBe("policy");
    expect(nextStep(d, SENIOR).code).toBe("wait_policy");
  });

  it("offers the second approval only to a senior editor who has not reviewed this version", () => {
    const g = gate({ ...SENSITIVE, editorial_ok: true, policy_ok: true });
    const mine = { stage: "editorial", decision: "accept", by_me: true };
    expect(nextStep(data("second_approval", { gate: g }), SENIOR).code).toBe("second");
    expect(nextStep(data("second_approval", { gate: g }), ADMIN).code).toBe("wait_second");
    expect(nextStep(data("second_approval", { gate: g, reviews: [{ ...mine, current: true }] }), SENIOR).code).toBe("wait_second");
    expect(nextStep(data("second_approval", { gate: g, reviews: [{ ...mine, current: false }] }), SENIOR).code).toBe("second");
  });
});

describe("after a review", () => {
  it("moves on along the right path once the stage is complete", () => {
    expect(nextTransition(data("editorial_review"))).toBeNull();
    expect(nextTransition(data("editorial_review", { gate: gate({ editorial_ok: true }) }))).toBe("approved");
    expect(nextTransition(data("editorial_review", { gate: gate({ ...SENSITIVE, editorial_ok: true }) }))).toBe("policy_review");
    const g = { ...SENSITIVE, editorial_ok: true, policy_ok: true };
    expect(nextTransition(data("policy_review", { gate: gate(g) }))).toBe("second_approval");
    expect(nextTransition(data("policy_review", { gate: gate({ ...g, requires_second: false }) }))).toBe("approved");
    expect(nextTransition(data("second_approval", { gate: gate({ ...g, second_ok: true }) }))).toBe("approved");
  });

  it("does not move on while a claim waits", () => {
    expect(
      nextTransition(data("editorial_review", { gate: gate({ editorial_ok: true }), claims: [claim("a", { status: "proposed" })] })),
    ).toBeNull();
  });

  it("offers publishing, and only to a senior editor after a second approval", () => {
    const g = gate({ ...SENSITIVE, editorial_ok: true, policy_ok: true, second_ok: true });
    expect(nextStep(data("approved", { gate: gate({ editorial_ok: true }) }), EDITOR).title).toBe("Publish version 1");
    expect(nextStep(data("approved", { gate: gate({ editorial_ok: true }), entity: { live_version_no: 2 } }), EDITOR).title).toBe("Publish version 3");
    expect(nextStep(data("approved", { gate: g }), EDITOR).code).toBe("wait_publish");
    expect(nextStep(data("approved", { gate: g }), SENIOR).code).toBe("publish");
  });

  it("puts an unfinished 3D model before publishing, but not before a changed profile", () => {
    expect(nextStep(data("approved", { gate: gate({ editorial_ok: true }) }), EDITOR, true).code).toBe("finish_model");
    expect(nextStep(data("approved"), EDITOR, true).code).toBe("changed");
    expect(nextStep(data("draft"), EDITOR, true).code).toBe("submit");
  });

  it("says an approved profile changed instead of offering to publish it", () => {
    const edited = data("approved");
    expect(changedSinceReview(edited)).toBe(true);
    expect(nextStep(edited, SENIOR).code).toBe("changed");
    expect(changedSinceReview(data("approved", { gate: gate({ editorial_ok: true }), claims: [claim("a"), claim("b", { status: "proposed" })] }))).toBe(true);
    expect(changedSinceReview(data("approved", { gate: gate({ editorial_ok: true }) }))).toBe(false);
    expect(changedSinceReview(data("editorial_review"))).toBe(false);
  });
});

describe("worthChecking", () => {
  const full = [claim("a", { property: "deployment" }), claim("b", { property: "software" })];
  const fine = { inCategory: true, capabilityLinks: {} };

  it("asks for a source when a status says the robot is sold or in use", () => {
    expect(worthChecking(data("approved", { claims: full }), fine)).toEqual([]);
    const without = data("approved", { claims: [claim("b", { property: "software" })] });
    expect(worthChecking(without, fine)[0]).toContain("Status unclear");
    expect(worthChecking({ ...without, entity: { ...without.entity, deployment_status_code: "status_unclear" } }, fine)).toEqual([]);
  });

  it("names a missing category, capability class and software stack", () => {
    const d = data("approved", { claims: [claim("a", { property: "deployment" }), claim("c", { property: "capability" })] });
    expect(worthChecking(d, { inCategory: false, capabilityLinks: {} })).toHaveLength(3);
    expect(worthChecking(d, { inCategory: true, capabilityLinks: { c: "navigation" } })).toHaveLength(1);
  });
});

describe("the list of profiles", () => {
  const row = (name: string, status: string, pending = 0): ProfileRow => ({
    id: name,
    canonical_name: name,
    status,
    claim_count: 3,
    pending_claims: pending,
  });

  it("says what each profile waits for", () => {
    expect(rowNextStep(row("A", "draft", 2))).toBe("Review 2 claims");
    expect(rowNextStep(row("A", "draft"))).toBe("Submit for review");
    expect(rowNextStep(row("A", "approved"))).toBe("Publish");
    expect(needsReview(row("A", "draft"))).toBe(false);
  });

  it("leads through every profile that needs a review, by name and round again", () => {
    const rows = [row("Tally", "editorial_review"), row("Atlas", "draft", 1), row("Moxi", "approved"), row("Jackal", "editorial_review")];
    expect(nextToReview(rows, { id: "Jackal", name: "Jackal" })).toMatchObject({ next: { id: "Tally" }, count: 2 });
    expect(nextToReview(rows, { id: "Tally", name: "Tally" })).toMatchObject({ next: { id: "Atlas" }, count: 2 });
    expect(nextToReview([row("Moxi", "approved")], { id: "x", name: "x" })).toBeNull();
  });
});

describe("external review (STU-14)", () => {
  const needed = { requires_external: true };
  const reviewed = data("editorial_review", { gate: gate({ ...needed, editorial_ok: true }) });

  it("holds the profile when only the outside review is missing, and says who records it", () => {
    expect(waitsForExternal(reviewed)).toBe(true);
    expect(nextTransition(reviewed)).toBeNull();
    expect(nextStep(reviewed, SENIOR)).toMatchObject({ code: "external", turn: "you" });
    expect(nextStep(reviewed, ADMIN).code).toBe("external");
    expect(nextStep(reviewed, EDITOR)).toMatchObject({ code: "wait_external", turn: "other" });
    expect(nextStep({ ...reviewed, submitted_by_me: true }, SENIOR).code).toBe("wait_external");
  });

  it("does not come before the reviews inside the team", () => {
    expect(nextStep(data("editorial_review", { gate: gate(needed) }), SENIOR).code).toBe("editorial");
    const sensitive = data("editorial_review", { gate: gate({ ...SENSITIVE, ...needed, editorial_ok: true }) });
    expect(nextTransition(sensitive)).toBe("policy_review");
    const second = { ...SENSITIVE, ...needed, editorial_ok: true, policy_ok: true };
    expect(nextStep(data("second_approval", { gate: gate(second) }), SENIOR).code).toBe("second");
    expect(nextStep(data("second_approval", { gate: gate({ ...second, second_ok: true }) }), SENIOR).code).toBe("external");
  });

  it("lets the profile on once the review passed, and stops publishing if it is asked for late", () => {
    const passed = gate({ ...needed, editorial_ok: true, external_ok: true });
    expect(nextTransition(data("editorial_review", { gate: passed }))).toBe("approved");
    expect(nextStep(data("approved", { gate: passed }), EDITOR).code).toBe("publish");
    expect(nextStep(data("approved", { gate: gate({ ...needed, editorial_ok: true }) }), EDITOR).code).toBe("wait_external");
  });

  it("sends a version that failed back to draft", () => {
    const failed = data("editorial_review", { gate: gate({ ...needed, external_failed: true }) });
    expect(nextStep(failed, SENIOR).code).toBe("external_failed");
  });
});
