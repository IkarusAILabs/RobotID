import type { Metadata } from "next";
import Link from "next/link";
import { brand, LastVerified, MaturityLabel } from "@platform/ui";
import { pageMetadata } from "../../lib/seo/site";
import { parseEvidenceProfiles, type EvidenceProfileSummary } from "../../lib/evidence-profiles";
import { createSupabasePublicClient } from "../../lib/supabase/public";

export const metadata: Metadata = pageMetadata({
  title: "Robotics Universe",
  description:
    "Evidence profiles of real robots: what each one can verifiably do, what is only claimed, where every claim comes from and when it was last checked.",
  path: "/universe",
  siteName: brand.productName,
});

/** Static with periodic regeneration (architecture_overview.md §13). */
export const revalidate = 300;

type LoadResult =
  | { kind: "not_configured" }
  | { kind: "error" }
  | { kind: "ok"; profiles: EvidenceProfileSummary[] };

interface PublicViewClient {
  from(view: "evidence_profiles"): {
    select(columns: string): {
      limit(count: number): PromiseLike<{ data: unknown; error: unknown }>;
    };
  };
}

async function loadProfiles(): Promise<LoadResult> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return { kind: "not_configured" };
  try {
    const client = supabase as unknown as PublicViewClient;
    const { data, error } = await client.from("evidence_profiles").select("*").limit(100);
    if (error) return { kind: "error" };
    return { kind: "ok", profiles: parseEvidenceProfiles(data) };
  } catch {
    return { kind: "error" };
  }
}

/** S-02 Browse (first slice): a plain list of published evidence profiles. */
export default async function UniversePage() {
  const result = await loadProfiles();

  return (
    <div>
      <h1 className="text-3xl font-semibold mb-3">Robotics Universe</h1>
      <p className="max-w-prose mb-6 text-ink-secondary">
        Published evidence profiles of real robots. Each profile shows what a robot can verifiably
        do, what is only claimed, and when we last checked.
      </p>

      {result.kind === "not_configured" ? (
        <section aria-labelledby="empty-title" className="max-w-prose rounded-lg border border-subtle bg-surface p-5" data-testid="universe-empty">
          <h2 id="empty-title" className="text-xl font-semibold mb-2">
            No profiles to show
          </h2>
          <p className="mb-2">
            This site is not connected to a data source, so there are no published profiles to
            list. Nothing has been published yet in any case.
          </p>
          <p>
            Read <Link href="/methods">how profiles will be labelled</Link>.
          </p>
        </section>
      ) : null}

      {result.kind === "error" ? (
        <section aria-labelledby="error-title" className="max-w-prose rounded-lg border border-subtle bg-surface p-5">
          <h2 id="error-title" className="text-xl font-semibold mb-2">
            We couldn&apos;t load the profiles
          </h2>
          <p>Please try again later. The rest of the site still works.</p>
        </section>
      ) : null}

      {result.kind === "ok" && result.profiles.length === 0 ? (
        <section aria-labelledby="empty-title" className="max-w-prose rounded-lg border border-subtle bg-surface p-5" data-testid="universe-empty">
          <h2 id="empty-title" className="text-xl font-semibold mb-2">
            No profiles published yet
          </h2>
          <p>Profiles appear here once they have been reviewed and approved by our editors.</p>
        </section>
      ) : null}

      {result.kind === "ok" && result.profiles.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Published evidence profiles">
          {result.profiles.map((p) => (
            <li key={p.slug} className="rounded-lg border border-subtle bg-surface p-4">
              <h2 className="text-lg font-semibold mb-2">
                <Link href={`/universe/${p.slug}`}>{p.name}</Link>
              </h2>
              <div className="flex flex-col items-start gap-2">
                {p.maturity ? <MaturityLabel maturity={p.maturity} /> : null}
                {p.lastVerified ? <LastVerified date={p.lastVerified} /> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
