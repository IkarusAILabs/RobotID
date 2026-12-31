import type { ProfileClaim } from "./snapshot";

/**
 * Safety standards on a robot's profile. We record what is documented and who says it. We never
 * decide whether a robot meets a standard, never call one "compliant" or "not compliant", and
 * never treat an empty record as a finding about the robot or its maker.
 */
export const SAFETY_STANDARD_PROPERTY = "safety_standard";

export function isSafetyStandardClaim(claim: { property: string }): boolean {
  return claim.property === SAFETY_STANDARD_PROPERTY;
}

/** Who stands behind the statement, in words that neither endorse nor doubt it. */
export function safetyStatementSource(claim: Pick<ProfileClaim, "evidenceClass" | "disputed">): string {
  if (claim.disputed) return "This is an allegation that someone disputes. We have not established whether it is true.";
  switch (claim.evidenceClass) {
    case "IV":
      return "Confirmed by a source independent of the maker.";
    case "MD":
      return "Stated by the maker. We quote the statement and have not checked it independently.";
    case "RD":
      return "Described in published research.";
    case "PR":
      return "Reported by a public source other than the maker.";
    default:
      return "We have not been able to confirm this statement.";
  }
}
