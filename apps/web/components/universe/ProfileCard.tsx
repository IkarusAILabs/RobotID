import Link from "next/link";
import { LastVerified, MaturityLabel } from "@platform/ui";
import type { ProfileSnapshot } from "../../lib/profile/snapshot";
import { categoriesForProfile, isTwoDOnly } from "../../lib/universe/categories";
import { bodyFormByCode } from "../../lib/universe/body-forms";

/**
 * A published robot as an exploration card: name, maker, category, deployment status,
 * maturity and what media exists. Every field comes from the reviewed snapshot; nothing is
 * filled in when it is missing.
 */
export function ProfileCard({
  profile: p,
  headingLevel = 3,
  note,
}: {
  profile: ProfileSnapshot;
  headingLevel?: 2 | 3;
  /** One extra line, e.g. "Added 30 December 2026" on lists of new robots. */
  note?: string;
}) {
  const categories = categoriesForProfile(p);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const policy2d = isTwoDOnly(p);
  const illustrative = Boolean(bodyFormByCode(p.bodyForm)?.explorerModel);
  return (
    <article className="ds-card" data-testid="profile-card">
      <p className="ds-card__meta">
        {categories.length > 0 ? categories.map((c) => c.name).join(" · ") : "Robot profile"}
      </p>
      <Heading className="ds-card__title">
        <Link className="ds-card__link" href={`/universe/${p.slug}`}>
          {p.name}
        </Link>
      </Heading>
      {p.nonAffiliationName ? (
        <p className="text-sm text-ink-secondary">Maker: {p.nonAffiliationName}</p>
      ) : null}
      {p.modelLine ? <p className="text-sm text-ink-secondary">{p.modelLine}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {p.maturity ? (
          <MaturityLabel maturity={p.maturity} discontinued={p.deploymentStatusDiscontinued} />
        ) : null}
        {p.deploymentStatus ? <span className="ds-tag">{p.deploymentStatus}</span> : null}
      </div>
      <p className="text-sm text-ink-secondary">
        {policy2d ? "Shown in 2D by policy" : illustrative ? "Illustrative 3D model of this kind of robot" : "2D profile"}
        {" · "}
        {p.claims.length} reviewed {p.claims.length === 1 ? "claim" : "claims"}
      </p>
      {note ? <p className="text-sm text-ink-secondary">{note}</p> : null}
      {p.lastVerified ? <LastVerified date={p.lastVerified} /> : null}
    </article>
  );
}
