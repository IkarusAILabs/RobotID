import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { card, notice } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import { formatDay } from "../../../../lib/learning/academy";
import { parseEvidenceList, REVIEW_STATES, REVIEWED, type EvidenceRow } from "../../../../lib/marketplace/assurance";

export const metadata: Metadata = { title: "Evidence · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  reviewed: "Saved. The label beside the statement follows from it now.",
  second: "Saved. It counts as “Document verified” until a second reviewer says the same.",
  refused: "Saved. The company sees your message on its page Evidence. The site does not write to it.",
};

/** /studio/marketplace/evidence: documents that need a reviewer (ADR-025). */
export default async function EvidenceQueuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireStudio("/studio/marketplace/evidence");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Evidence" />;
  let refused = false;
  let list: EvidenceRow[] | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("studio_evidence");
    refused = error?.code === "42501";
    list = error ? null : parseEvidenceList(data);
  } catch {
    list = null;
  }
  const done = typeof query.done === "string" ? DONE[query.done] : undefined;
  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/marketplace">
      <h1 className="mb-2 text-3xl font-semibold">Evidence</h1>
      {done ? (
        <p role="status" className={notice} data-testid="evidence-done">
          {done}
        </p>
      ) : null}
      {refused ? (
        <p className="max-w-prose" data-testid="evidence-closed">
          This page is for staff with the right “Supplier evidence review”, while the marketplace is switched on. An admin gives the
          right under Staff roles.
        </p>
      ) : !list ? (
        <p role="alert">The documents could not be loaded. Reload the page to try again.</p>
      ) : (
        <>
          <p className="mb-6 max-w-prose text-ink-secondary">
            Documents that companies name in a listing that is waiting or published. You confirm what a document is and covers, not
            that the product is safe. Companies you belong to are not shown to you. Open one
            that was reviewed to correct a mistake: the last review counts. <Link href="/trust">What readers are told</Link>
          </p>
          {list.every((e) => REVIEWED.includes(e.state)) ? <p className="mb-6">Nothing needs a reviewer.</p> : null}
          {Object.entries(REVIEW_STATES).map(([state, title]) => {
            const items = list.filter((e) => e.state === state);
            return items.length === 0 ? null : (
              <section key={state} aria-labelledby={`state-${state}`} className="mb-10 max-w-prose" data-testid={`evidence-${state}`}>
                <h2 id={`state-${state}`} className="mb-4 text-2xl font-semibold">
                  {title} ({items.length})
                </h2>
                <ul className="grid gap-4">
                  {items.map((e) => (
                    <li key={`${e.versionId}-${e.claimId}-${e.documentId}`} className={card}>
                      <h3 className="break-words text-xl font-semibold">
                        <Link href={`/studio/marketplace/evidence/${e.versionId}/${e.claimId}/${e.documentId}`}>
                          {e.document}, for {e.about}
                        </Link>
                      </h3>
                      <p className="break-words">{e.aboutCompany ? `${e.company}, about the company` : `${e.solution}, ${e.company}`}</p>
                      <p className="text-sm text-ink-secondary">
                        Submitted {formatDay(e.at)}
                        {e.expiresOn ? `. Document expires ${formatDay(e.expiresOn)}` : ""}
                      </p>
                      {e.mine && !REVIEWED.includes(e.state) ? <p className="text-sm">Somebody else has to do this one.</p> : null}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </StudioChrome>
  );
}
