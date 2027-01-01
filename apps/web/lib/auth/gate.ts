import { mfaPathFor, signInPathFor } from "./redirect";

/**
 * Route protection rules applied by proxy.ts (and repeated in the pages as defence in
 * depth). Pure, so it can be unit-tested without Next or Supabase.
 *
 * - /profile/**              signed-in user
 * - /workspace/**            signed-in user (the page answers 404 while the marketplace is closed to them)
 * - /solutions/**            signed-in user (the same, until the marketplace opens)
 * - /trust                   signed-in user (the same: it explains the labels of listings)
 * - /ready/members/**        signed-in user (early-access readiness content, RDY-05/06/07)
 * - /studio/mfa              signed-in staff (any assurance level: this is where aal2 is reached)
 * - /studio/guide            signed-in staff (any assurance level: new staff read it before
 *                            they have set up two-step verification)
 * - /studio/** (all others)  signed-in staff at aal2 (AUTH-07); staff at aal1 go to /studio/mfa
 * Non-staff are sent to their profile; the studio is not described to them.
 */
export type ProtectedArea = "profile" | "workspace" | "members" | "studio" | "studio_mfa" | null;

/** Studio paths open to staff before they reach aal2 (area "studio_mfa"). */
const STUDIO_ANY_AAL = ["/studio/mfa", "/studio/guide"] as const;

export function protectedAreaOf(pathname: string): ProtectedArea {
  if (pathname === "/profile" || pathname.startsWith("/profile/")) return "profile";
  if (pathname === "/workspace" || pathname.startsWith("/workspace/")) return "workspace";
  if (pathname === "/solutions" || pathname.startsWith("/solutions/")) return "workspace";
  if (pathname === "/trust") return "workspace";
  if (pathname === "/ready/members" || pathname.startsWith("/ready/members/")) return "members";
  if (STUDIO_ANY_AAL.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return "studio_mfa";
  if (pathname === "/studio" || pathname.startsWith("/studio/")) return "studio";
  return null;
}

export type Aal = "aal1" | "aal2";

export interface GateInput {
  pathname: string;
  search: string;
  hasUser: boolean;
  /** Only consulted for studio areas. */
  isStaff: boolean;
  aal: Aal | null;
}

export type GateDecision = { kind: "allow" } | { kind: "redirect"; to: string };

export const NON_STAFF_STUDIO_REDIRECT = "/profile";

export function decideAccess(input: GateInput): GateDecision {
  const area = protectedAreaOf(input.pathname);
  if (area === null) return { kind: "allow" };
  const here = `${input.pathname}${input.search}`;
  if (!input.hasUser) return { kind: "redirect", to: signInPathFor(here) };
  if (area === "profile" || area === "workspace" || area === "members") return { kind: "allow" };
  if (!input.isStaff) return { kind: "redirect", to: NON_STAFF_STUDIO_REDIRECT };
  if (area === "studio_mfa") return { kind: "allow" };
  if (input.aal !== "aal2") return { kind: "redirect", to: mfaPathFor(here) };
  return { kind: "allow" };
}
