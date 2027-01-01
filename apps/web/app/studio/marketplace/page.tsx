import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { card, notice } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { formatWhen } from "../../../lib/learning/checks";
import { parseModeration } from "../../../lib/marketplace/listings";

export const metadata: Metadata = { title: "Listings · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  published: "Published.",
  changes: "We have asked for changes. The company sees the reasons and your message in its workspace. The site does not write to it.",
  removed: "The listing is removed. The company sees the reasons and your message.",
};

/** /studio/marketplace: moderators see what companies have submitted and what is published (ADR-022). */
export default async function ModerationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireStudio("/studio/marketplace");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Listings" />;
  let refused = false;
  let lists: ReturnType<typeof parseModeration> = null;
  try {
    const { data, error } = await ctx.supabase.rpc("studio_listings");
    refused = error?.code === "42501";
    lists = error ? null : parseModeration(data);
  } catch {
    lists = null;
  }
  const done = typeof query.done === "string" ? DONE[query.done] : undefined;
  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/marketplace">
      <h1 className="mb-2 text-3xl font-semibold">Listings</h1>
      {done ? (
        <p role="status" className={notice} data-testid="moderation-done">
          {done}
        </p>
      ) : null}
      {refused ? (
        <p className="max-w-prose" data-testid="moderation-closed">
          This page is for staff with the right “Marketplace moderation”, while the marketplace is switched on. An admin gives
          the right under Staff roles.
        </p>
      ) : !lists ? (
        <p role="alert">The listings could not be loaded. Reload the page to try again.</p>
      ) : (
        <>
          <p className="mb-6 max-w-prose text-ink-secondary">
            Check that the company exists, and that a buyer can understand the listing and is not misled. You do not confirm that
            the product does what it says. Companies you belong to are not shown to you.
          </p>
          <section aria-labelledby="waiting-title" className="mb-10">
            <h2 id="waiting-title" className="mb-4 text-2xl font-semibold">
              Waiting ({lists.waiting.length})
            </h2>
            {lists.waiting.length === 0 ? <p>Nothing is waiting.</p> : null}
            <ul className="grid max-w-prose gap-4" data-testid="listings-waiting">
              {lists.waiting.map((l) => (
                <li key={l.id} className={card}>
                  <h3 className="break-words text-xl font-semibold">
                    <Link href={`/studio/marketplace/${l.id}`}>{l.name}</Link>
                  </h3>
                  <p>
                    {l.company}, version {l.version}
                  </p>
                  <p className="text-sm text-ink-secondary">
                    Submitted {formatWhen(l.at)}. Company {l.companyChecked ? "checked" : "not checked yet"}.
                  </p>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="published-title">
            <h2 id="published-title" className="mb-4 text-2xl font-semibold">
              Published ({lists.published.length})
            </h2>
            {lists.published.length === 0 ? <p>Nothing is published.</p> : null}
            <ul className="grid max-w-prose gap-4" data-testid="listings-published">
              {lists.published.map((l) => (
                <li key={l.id} className={card}>
                  <h3 className="break-words text-xl font-semibold">
                    <Link href={`/studio/marketplace/${l.id}`}>{l.name}</Link>
                  </h3>
                  <p>
                    {l.company}, version {l.version}
                  </p>
                  <p className="text-sm text-ink-secondary">Published {formatWhen(l.at)}</p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </StudioChrome>
  );
}
