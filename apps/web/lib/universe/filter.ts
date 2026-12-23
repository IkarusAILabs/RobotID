import { EVIDENCE_CLASSES, MATURITY_LEVELS, type EvidenceClass, type Maturity } from "@platform/ui";
import type { ProfileSnapshot } from "../profile/snapshot";
import { categoriesForProfile, isCategoryCode, type CategoryCode } from "./categories";

/**
 * CAT-01 search and CAT-02 filters for /universe. Pure, so the page can stay static and filter
 * in the browser. Results are always sorted by name: there is no danger, risk or "best" sort
 * (CAT-02 acceptance). Autonomy has no filter until most profiles are assessed: it would hide the rest.
 */
export interface UniverseFilter {
  q: string;
  category: CategoryCode | null;
  maturity: Maturity | null;
  status: string | null;
  evidence: EvidenceClass | null;
}

export const EMPTY_FILTER: UniverseFilter = {
  q: "",
  category: null,
  maturity: null,
  status: null,
  evidence: null,
};

const norm = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function matches(p: ProfileSnapshot, f: UniverseFilter): boolean {
  if (f.q) {
    const hay = norm([p.name, p.modelLine ?? "", p.nonAffiliationName ?? ""].join(" "));
    if (
      !norm(f.q)
        .split(/\s+/)
        .every((term) => hay.includes(term))
    )
      return false;
  }
  if (f.category && !categoriesForProfile(p).some((c) => c.code === f.category)) return false;
  if (f.maturity && p.maturity !== f.maturity) return false;
  if (f.status && p.deploymentStatusCode !== f.status) return false;
  if (f.evidence && !p.claims.some((c) => c.evidenceClass === f.evidence)) return false;
  return true;
}

export function filterProfiles(
  profiles: readonly ProfileSnapshot[],
  f: UniverseFilter,
): ProfileSnapshot[] {
  return profiles
    .filter((p) => matches(p, f))
    .sort((a, b) => a.name.localeCompare(b.name, "en-GB"));
}

/** Deployment statuses that occur in the published set, for the status filter's options. */
export function statusOptions(
  profiles: readonly ProfileSnapshot[],
): { code: string; label: string }[] {
  const seen = new Map<string, string>();
  for (const p of profiles) {
    if (p.deploymentStatusCode && p.deploymentStatus)
      seen.set(p.deploymentStatusCode, p.deploymentStatus);
  }
  return [...seen]
    .map(([code, label]) => ({ code, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "en-GB"));
}

const MAX_Q = 80;

export function parseFilter(params: URLSearchParams): UniverseFilter {
  const category = params.get("category");
  const maturity = params.get("maturity");
  const evidence = params.get("evidence");
  const status = params.get("status");
  return {
    q: (params.get("q") ?? "").slice(0, MAX_Q),
    category: category && isCategoryCode(category) ? category : null,
    maturity:
      maturity && (MATURITY_LEVELS as readonly string[]).includes(maturity)
        ? (maturity as Maturity)
        : null,
    status: status && /^[a-z_]{1,40}$/.test(status) ? status : null,
    evidence:
      evidence && (EVIDENCE_CLASSES as readonly string[]).includes(evidence)
        ? (evidence as EvidenceClass)
        : null,
  };
}

export function serializeFilter(f: UniverseFilter): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.category) p.set("category", f.category);
  if (f.maturity) p.set("maturity", f.maturity);
  if (f.status) p.set("status", f.status);
  if (f.evidence) p.set("evidence", f.evidence);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const isEmptyFilter = (f: UniverseFilter) =>
  !f.q.trim() && !f.category && !f.maturity && !f.status && !f.evidence;
