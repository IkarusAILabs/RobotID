/**
 * The status of every policy page. A page changes status by pull request only; nothing here moves
 * on its own. "published" needs a named approver and a date, which policyProblems() checks in CI:
 * a page being written, or drafted with AI help, is not approval.
 */
export type PolicyStatus = "draft" | "pending_review" | "published" | "archived";

export interface Policy {
  path: string;
  status: PolicyStatus;
  /** The date the current text was written. */
  version: string;
  /** Who approved this version, and when (YYYY-MM-DD). Only with "published". */
  approval?: { by: string; on: string };
}

export const POLICIES = {
  about: { path: "/about", status: "draft", version: "2027-01-01" },
  methods: { path: "/methods", status: "draft", version: "2026-12-31" },
  // The same two pages once the marketplace is open (ADR-029). Each text needs its own approval.
  aboutOpen: { path: "/about", status: "draft", version: "2027-01-02" },
  methodsOpen: { path: "/methods", status: "draft", version: "2027-01-02" },
  contentPolicy: { path: "/content-policy", status: "draft", version: "2026-12-31" },
  corrections: { path: "/corrections", status: "draft", version: "2026-12-31" },
  accessibility: { path: "/accessibility", status: "draft", version: "2026-12-31" },
  licences: { path: "/licences", status: "draft", version: "2026-12-31" },
  privacy: { path: "/privacy", status: "draft", version: "2026-12-31" },
  cookies: { path: "/cookies", status: "draft", version: "2026-12-31" },
  terms: { path: "/terms", status: "draft", version: "2026-12-31" },
  acceptableUse: { path: "/acceptable-use", status: "draft", version: "2026-12-31" },
} as const satisfies Record<string, Policy>;

export type PolicyKey = keyof typeof POLICIES;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Problems with a policy record, as sentences; empty when it is consistent. */
export function policyProblems(key: string, p: Policy): string[] {
  const out: string[] = [];
  if (!DAY.test(p.version)) out.push(`${key}: the version must be a date.`);
  if (p.status === "published") {
    if (!p.approval?.by.trim() || !DAY.test(p.approval.on)) out.push(`${key}: a published policy needs an approver and a date.`);
    else if (p.approval.on < p.version) out.push(`${key}: the approval is older than the text.`);
  } else if (p.approval) {
    out.push(`${key}: only a published policy has an approval.`);
  }
  return out;
}

/** The line shown at the top of the page. */
export function policyNote(p: Policy): { label: string; text: string } {
  switch (p.status) {
    case "draft":
      return {
        label: "Draft.",
        text: "This page describes how the site works today. It has not had legal review or final approval, so it may change.",
      };
    case "pending_review":
      return { label: "Waiting for review.", text: "The text is finished and is being reviewed. It is not final yet." };
    case "archived":
      return { label: "Archived.", text: "This is an earlier version, kept for the record. It no longer applies." };
    case "published":
      return { label: "Current version.", text: `In force since ${p.approval?.on ?? p.version}.` };
  }
}
