import { brand, formatLongDate, maturityText, type Maturity } from "@platform/ui";
import type { ProfileSnapshot } from "./snapshot";

/**
 * CAT-15: what a profile's share card says. A card travels without its page, so the maturity
 * label and the non-affiliation note are part of the picture. It carries no score and no claim
 * values, which would lose their sources here.
 */
export interface ShareCard {
  name: string;
  maturity: Maturity | null;
  maturityLabel: string;
  status: string | null;
  evidence: string;
  nonAffiliation: string;
}

export function shareCard(p: ProfileSnapshot): ShareCard {
  const label = p.maturity ? maturityText[p.maturity] : "Not established";
  const checked = p.lastVerified ? formatLongDate(p.lastVerified) : null;
  const claims = `${p.claims.length} sourced ${p.claims.length === 1 ? "claim" : "claims"}`;
  return {
    name: p.name,
    maturity: p.maturity,
    maturityLabel: p.deploymentStatusDiscontinued && p.maturity === "existing" ? `${label}, discontinued` : label,
    status: p.deploymentStatus,
    evidence: checked ? `${claims}, last checked ${checked}` : claims,
    nonAffiliation: p.nonAffiliationName
      ? `Not affiliated with, endorsed by or sponsored by ${p.nonAffiliationName.replace(/\.$/, "")}.`
      : "Not affiliated with, endorsed by or sponsored by the maker.",
  };
}

/** The card in words, for people who cannot see the image. */
export function cardAlt(c: ShareCard): string {
  const status = c.status ? ` Deployment status: ${c.status}.` : "";
  return `${brand.productName} evidence profile: ${c.name}. Maturity: ${c.maturityLabel}.${status} ${c.evidence}. ${c.nonAffiliation}`;
}

/** Sites keep a copy of a card by its address, so each published version has its own. */
export function cardPath(slug: string, versionNo: number | null): string {
  return `/universe/${slug}/card${versionNo ? `?v=${versionNo}` : ""}`;
}
