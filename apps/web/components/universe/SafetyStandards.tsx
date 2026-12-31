import Link from "next/link";
import type { ReactNode } from "react";
import { safetyStatementSource } from "../../lib/profile/safety-standards";
import type { ProfileClaim } from "../../lib/profile/snapshot";
import { HOME_SAFETY_PATH, HOME_SAFETY_QUESTION } from "../../lib/readiness/home-question";

/**
 * What is documented about safety standards for one robot, and who says it. There is no verdict,
 * score or badge, and an empty record is described as a gap in our work, not a fault in the robot.
 */
export function SafetyStandards({
  name,
  slug,
  forHomes,
  claims,
  renderClaim,
}: {
  name: string;
  slug: string;
  /** The profile is in the domestic category, so the home question is the one to ask. */
  forHomes: boolean;
  claims: readonly ProfileClaim[];
  renderClaim: (claim: ProfileClaim, note: ReactNode) => ReactNode;
}) {
  return (
    <section aria-labelledby="safety-title" className="mb-8" data-testid="profile-safety">
      <h2 id="safety-title" className="mb-2 text-2xl font-semibold">
        Safety standards
      </h2>
      <p className="mb-4 max-w-prose text-ink-secondary">
        What public documents say about the safety standards, certificates and declarations for this robot, and who says it.
        We record statements. We do not test robots or decide whether they meet a standard.
      </p>
      {claims.length > 0 ? (
        <dl className="mb-4 grid gap-6">
          {claims.map((c) => renderClaim(c, <p className="mb-2 font-medium">{safetyStatementSource(c)}</p>))}
        </dl>
      ) : (
        <p className="mb-4 max-w-prose" data-testid="safety-empty">
          We have not recorded any public information about safety standards for {name} yet. This is a gap in our record. It
          does not mean that the robot is unsafe, or that it has no certificate.
        </p>
      )}
      <p className="mb-2 max-w-prose">
        <Link href={HOME_SAFETY_PATH}>{forHomes ? HOME_SAFETY_QUESTION : "What safety standards and marks can tell you"}</Link>
      </p>
      <p className="max-w-prose text-sm">
        Do you make {name}, or know of a public certificate or declaration?{" "}
        <Link href={`/corrections/report?profile=${slug}`}>Send our editors its address</Link>.
      </p>
    </section>
  );
}
