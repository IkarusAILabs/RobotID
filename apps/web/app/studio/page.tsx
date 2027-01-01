import type { Metadata } from "next";
import { StudioChrome, StudioNotConfigured } from "../../components/studio/StudioChrome";
import Link from "next/link";
import { card } from "../../components/ui-classes";
import { WORKFLOW_STATUS_LABELS } from "../../lib/studio/vocab";
import { requireStudio } from "../../lib/auth/studio";
import { formatLongDate } from "@platform/ui";
import { propertyLabel } from "../../lib/profile/properties";
import { IN_REVIEW, parseConcepts } from "../../lib/studio/concepts";
import { parseReverificationQueue } from "../../lib/studio/reverification";

export const metadata: Metadata = {
  title: "Studio",
  robots: { index: false, follow: false },
};

interface QueueRow {
  id: string;
  canonical_name: string;
  status: string;
  pending_claims: number;
}

const WAITING = new Set(["editorial_review", "policy_review", "second_approval", "approved"]);

/** ST-01 Studio dashboard. Staff at aal2 only (AUTH-07). */
export default async function StudioPage() {
  const ctx = await requireStudio("/studio");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Studio" />;

  const { data } = await ctx.supabase.rpc("studio_entities");
  const rows: QueueRow[] = Array.isArray(data) ? (data as QueueRow[]) : [];
  const waiting = rows.filter((r) => WAITING.has(r.status));
  const claimsWaiting = rows.filter((r) => r.pending_claims > 0);
  const { data: queueData } = await ctx.supabase.rpc("studio_reverification_queue", { p_within_days: 60 });
  const queue = parseReverificationQueue(queueData);
  const { data: conceptData } = await ctx.supabase.rpc("studio_concepts");
  const concepts = parseConcepts(conceptData)?.concepts ?? [];
  const proposals = concepts.filter((c) => c.status === "proposal").length;
  const conceptsDue = concepts.filter((c) => c.evidence_open > 0 && c.status !== "withdrawn");
  const imagesWaiting = concepts.filter((c) => c.images_waiting > 0);
  const conceptsInReview = concepts.filter((c) => IN_REVIEW.includes(c.status)).length;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio">
      <h1 className="text-3xl font-semibold mb-2">Studio</h1>
      <p className="mb-8 max-w-prose text-ink-secondary">
        The editorial workspace. Build evidence profiles under Profiles, record what you read
        under Sources, and review each other&apos;s work here. New here? Start with the{" "}
        <Link href="/studio/guide">staff guide</Link>.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="queue-title" className={card} data-testid="studio-queue">
          <h2 id="queue-title" className="text-xl font-semibold mb-2">
            Profiles in review
          </h2>
          {waiting.length === 0 ? (
            <p>
              No profiles are waiting for review. You can review only what someone else has written
              and submitted: see{" "}
              <Link href="/studio/guide#editor">how a profile reaches review</Link>.
            </p>
          ) : null}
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
        {proposals + conceptsInReview + conceptsDue.length + imagesWaiting.length > 0 ? (
          <section aria-labelledby="concepts-queue-title" className={`${card} md:col-span-2`} data-testid="studio-concepts-queue">
            <h2 id="concepts-queue-title" className="text-xl font-semibold mb-2">
              Concepts
            </h2>
            <p>
              {proposals} waiting for the editorial lead and {conceptsInReview} in review: <Link href="/studio/concepts">open concepts</Link>.
            </p>
            {imagesWaiting.length > 0 ? (
              <>
                <p className="mt-2">Images waiting for an asset reviewer who did not add them:</p>
                <ul className="list-disc pl-6" data-testid="concept-images-waiting">
                  {imagesWaiting.map((c) => (
                    <li key={c.id}>
                      <Link href={`/studio/concepts/${c.id}/images`}>{c.code_name}</Link>: {c.images_waiting}{" "}
                      {c.images_waiting === 1 ? "image" : "images"}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {conceptsDue.length > 0 ? (
              <>
                <p className="mt-2">The evidence behind these changed. Someone who did not write them checks whether they still hold:</p>
                <ul className="list-disc pl-6">
                  {conceptsDue.map((c) => (
                    <li key={c.id}>
                      <Link href={`/studio/concepts/${c.id}/review`}>{c.code_name}</Link>: {c.evidence_open}{" "}
                      {c.evidence_open === 1 ? "change" : "changes"}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>
        ) : null}
        {ctx.grants.some((g) => g.capabilities.includes("marketplace_moderation")) ? (
          <section aria-labelledby="listings-queue-title" className={`${card} md:col-span-2`} data-testid="studio-listings">
            <h2 id="listings-queue-title" className="text-xl font-semibold mb-2">
              Listings
            </h2>
            <p>
              What companies have submitted, and what is published: <Link href="/studio/marketplace">open listings</Link>.
            </p>
          </section>
        ) : null}
        {ctx.grants.some((g) => g.capabilities.includes("evidence_review")) ? (
          <section aria-labelledby="evidence-queue-title" className={`${card} md:col-span-2`} data-testid="studio-evidence">
            <h2 id="evidence-queue-title" className="text-xl font-semibold mb-2">
              Supplier evidence
            </h2>
            <p>
              Documents that companies give for what they state about standards and cybersecurity:{" "}
              <Link href="/studio/marketplace/evidence">open evidence</Link>.
            </p>
          </section>
        ) : null}
        <section aria-labelledby="reverify-title" className={`${card} md:col-span-2`} data-testid="studio-reverify">
          <h2 id="reverify-title" className="text-xl font-semibold mb-2">
            Due re-verifications
          </h2>
          {queue === null ? (
            <p>The re-verification list could not be loaded. Reload the page.</p>
          ) : queue.items.length === 0 ? (
            <p>No published claim is overdue or due in the next {queue.withinDays} days.</p>
          ) : (
            <>
              <p className="mb-2">
                {queue.overdue} overdue, {queue.dueSoon} due in the next {queue.withinDays} days. To re-check a claim,
                reopen its profile with “Update this profile”, then use “Mark as re-verified” on the claim.
                {queue.items.length < queue.overdue + queue.dueSoon ? ` Showing the first ${queue.items.length}.` : ""}
              </p>
              <ul className="list-disc pl-6">
                {queue.items.map((i) => (
                  <li key={i.claimId}>
                    <Link href={`/studio/entities/${i.entityId}`}>{i.entityName}</Link>: {propertyLabel(i.property)} “{i.value}” —{" "}
                    {i.overdue ? <strong>overdue since {formatLongDate(i.due) ?? i.due}</strong> : <>due {formatLongDate(i.due) ?? i.due}</>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </StudioChrome>
  );
}
