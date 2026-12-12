import type { Metadata } from "next";
import { StudioChrome, StudioNotConfigured } from "../../components/studio/StudioChrome";
import Link from "next/link";
import { card } from "../../components/ui-classes";
import { WORKFLOW_STATUS_LABELS } from "../../lib/studio/vocab";
import { requireStudio } from "../../lib/auth/studio";

export const metadata: Metadata = {
  title: "Studio",
  robots: { index: false, follow: false },
};

const NOT_BUILT: { id: string; title: string; body: string }[] = [
  {
    id: "checks",
    title: "Due re-verifications",
    body: "Claims due for re-verification will appear here once re-verification schedules exist. Not built yet.",
  },
];

interface QueueRow {
  id: string;
  canonical_name: string;
  status: string;
  pending_claims: number;
}

const WAITING = new Set(["editorial_review", "policy_review", "second_approval", "approved"]);

/** ST-01 Studio dashboard (shell only). Staff at aal2 only (AUTH-07). */
export default async function StudioPage() {
  const ctx = await requireStudio("/studio");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Studio" />;

  const { data } = await ctx.supabase.rpc("studio_entities");
  const rows: QueueRow[] = Array.isArray(data) ? (data as QueueRow[]) : [];
  const waiting = rows.filter((r) => WAITING.has(r.status));
  const claimsWaiting = rows.filter((r) => r.pending_claims > 0);

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio">
      <h1 className="text-3xl font-semibold mb-2">Studio</h1>
      <p className="mb-8 max-w-prose text-ink-secondary">
        The editorial workspace. Build evidence profiles under Profiles, record what you read
        under Sources, and review each other&apos;s work here.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="queue-title" className={card} data-testid="studio-queue">
          <h2 id="queue-title" className="text-xl font-semibold mb-2">
            Profiles in review
          </h2>
          {waiting.length === 0 ? <p>No profiles are waiting for review.</p> : null}
          <ul className="list-disc pl-6">
            {waiting.map((r) => (
              <li key={r.id}>
                <Link href={`/studio/entities/${r.id}`}>{r.canonical_name}</Link>: {WORKFLOW_STATUS_LABELS[r.status] ?? r.status}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="claims-queue-title" className={card} data-testid="studio-claims-queue">
          <h2 id="claims-queue-title" className="text-xl font-semibold mb-2">
            Claims waiting for review
          </h2>
          {claimsWaiting.length === 0 ? <p>No claims are waiting for review.</p> : null}
          <ul className="list-disc pl-6">
            {claimsWaiting.map((r) => (
              <li key={r.id}>
                <Link href={`/studio/entities/${r.id}`}>{r.canonical_name}</Link>: {r.pending_claims}{" "}
                {r.pending_claims === 1 ? "claim" : "claims"}
              </li>
            ))}
          </ul>
        </section>
        {NOT_BUILT.map((s) => (
          <section key={s.id} aria-labelledby={`${s.id}-title`} className={card} data-testid={`studio-${s.id}`}>
            <h2 id={`${s.id}-title`} className="text-xl font-semibold mb-2">
              {s.title}
            </h2>
            <p className="mb-2">
              <strong>Not built yet.</strong>
            </p>
            <p className="text-ink-secondary">{s.body}</p>
          </section>
        ))}
      </div>
    </StudioChrome>
  );
}
