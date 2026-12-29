import Link from "next/link";
import type { ReactNode } from "react";
import { formatLongDate } from "@platform/ui";
import type { ClaimConflict } from "../../lib/profile/conflicts";
import type { ProfileClaim, ProfileReference } from "../../lib/profile/snapshot";

const day = (iso: string) => formatLongDate(iso) ?? iso;

/** The source and its dates, readable without opening the claim. */
export function sourceDates(r: ProfileReference): string {
  const published = r.publishedOn ? `published ${day(r.publishedOn)}` : "publication date not known";
  return `${r.publisher ?? r.title ?? "Untitled source"}, ${published}${r.retrievedOn ? `, read ${day(r.retrievedOn)}` : ""}`;
}

/** CAT-05 / DS-10: values that differ, side by side with sources and dates. */
export function ClaimConflicts({
  conflicts,
  renderClaim,
}: {
  conflicts: readonly ClaimConflict[];
  renderClaim: (claim: ProfileClaim, sources: ReactNode) => ReactNode;
}) {
  return conflicts.map((c) => (
    <section
      key={c.property}
      id={`conflict-${c.property}`}
      aria-labelledby={`conflict-${c.property}-title`}
      className="mb-8 scroll-mt-24"
      data-testid="claim-conflict"
    >
      <h3 id={`conflict-${c.property}-title`} className="mb-2 text-xl font-semibold">
        {c.label}: the published values differ
      </h3>
      <p className="mb-3 max-w-prose">
        The sources may disagree, or may describe different conditions. We show every value and do not average them or
        choose between them. <Link href="/methods#conflicting-values">How we handle this</Link>.
      </p>
      <dl className="grid gap-4 md:grid-cols-2">
        {c.claims.map((claim) =>
          renderClaim(
            claim,
            <ul className="mb-2 text-sm" data-testid="conflict-sources">
              {claim.references.map((r, i) => (
                <li key={i}>{sourceDates(r)}</li>
              ))}
            </ul>,
          ),
        )}
      </dl>
    </section>
  ));
}
