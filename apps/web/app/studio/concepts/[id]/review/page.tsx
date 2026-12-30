import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FictionBanner, formatLongDate } from "@platform/ui";
import { ExternalReviewFields } from "../../../../../components/studio/ExternalReview";
import { StudioChrome, StudioNotConfigured } from "../../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../../components/studio/StudioForm";
import { CheckboxField, RadioGroup, TextArea, TextField } from "../../../../../components/studio/fields";
import { card, dangerButton, notice, secondaryButton } from "../../../../../components/ui-classes";
import { requireStudio } from "../../../../../lib/auth/studio";
import { conceptPath } from "../../../../../lib/dreams/concepts";
import {
  ANSWER_OPTIONS,
  nextStep,
  openEvidence,
  parseConceptReview,
  UPLIFT_QUESTIONS,
  type ConceptReview,
} from "../../../../../lib/studio/concept-review";
import { CONCEPT_STATUS_LABELS } from "../../../../../lib/studio/concepts";
import { UUID_PATTERN } from "../../../../../lib/studio/parse";
import { REVIEW_DECISION_LABELS, REVIEW_STAGE_LABELS } from "../../../../../lib/studio/vocab";
import {
  publishConcept,
  recordConceptExternalReview,
  reopenConcept,
  reviewConcept,
  settleConceptEvidence,
  submitConcept,
  withdrawConcept,
} from "./actions";

export const metadata: Metadata = { title: "Concept review · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  submitted: "Submitted. Someone who did not write it does the editorial review.",
  reviewed: "Review recorded.",
  settled: "Recorded. The concept still holds after this change.",
  returned: "The concept is back in draft.",
  published: "Published. Readers can open it now.",
  withdrawn: "Withdrawn. It is off the site; its image can stay in a browser for up to an hour.",
};

/** STU-09, fourth slice: a finished concept goes through its reviews. */
export default async function ConceptReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const ctx = await requireStudio(`/studio/concepts/${id}/review`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Concept review" />;
  const { done } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_concept_review", { p_id: id });
  const review = error ? null : parseConceptReview(data);
  if (!error && !review) notFound();

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/concepts">
      <p className="mb-2">
        <Link href={`/studio/concepts/${id}`}>{review ? `${review.code_name}: elements` : "Back to the concept"}</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">{review ? `${review.code_name}: review` : "Concept review"}</h1>
      {done && DONE[done] ? (
        <p className={`${notice} mb-6`} role="status">
          {DONE[done]}
        </p>
      ) : null}
      {review ? <Review review={review} /> : <p className={notice}>The review could not be loaded. Reload the page to try again.</p>}
    </StudioChrome>
  );
}

function Review({ review: r }: { review: ConceptReview }) {
  const step = nextStep(r);
  const canReopen = ["editorial_review", "policy_review", "second_approval", "external_review", "approved", "published", "due_for_review", "withdrawn"].includes(r.status);
  return (
    <>
      <FictionBanner />
      <section aria-labelledby="next-title" className={`${card} my-6 max-w-3xl`} data-testid="concept-next">
        <h2 id="next-title" className="mb-2 text-xl font-semibold">
          {CONCEPT_STATUS_LABELS[r.status] ?? r.status}
        </h2>
        <p className="mb-3 max-w-prose">{step.text}</p>
        <p className="mb-3">
          Read: <Link href={`/studio/concepts/${r.id}`}>elements</Link>,{" "}
          <Link href={`/studio/concepts/${r.id}/perspectives`}>perspectives and safeguards</Link>,{" "}
          <Link href={`/studio/concepts/${r.id}/panels`}>science panels</Link>,{" "}
          <Link href={`/studio/concepts/${r.id}/images`}>images</Link>.
        </p>
        {r.published_version && r.slug ? (
          <p className="mb-3">
            On the site: <Link href={conceptPath(r.slug)}>version {r.published_version}</Link>
            {r.published_on ? `, published ${formatLongDate(r.published_on) ?? r.published_on}` : ""}.
          </p>
        ) : null}
        {step.action === "publish" ? <PublishForm review={r} /> : null}
        {step.action === "submit" ? (
          <StudioForm action={submitConcept} submitLabel="Submit for review" testId="submit-concept">
            <input type="hidden" name="conceptId" value={r.id} />
          </StudioForm>
        ) : null}
        {step.action === "review" ? <ReviewForm key={r.status} review={r} /> : null}
        {step.action === "external" ? (
          <StudioForm action={recordConceptExternalReview} submitLabel="Record external review" className="max-w-2xl"
            testId="external-review-form">
            <input type="hidden" name="conceptId" value={r.id} />
            <input type="hidden" name="version" value={r.version} />
            <ExternalReviewFields />
          </StudioForm>
        ) : null}
      </section>

      {r.evidence.length > 0 ? <Evidence review={r} /> : null}

      <section aria-labelledby="path-title" className="mb-6 max-w-prose">
        <h2 id="path-title" className="mb-2 text-xl font-semibold">
          The reviews a concept needs
        </h2>
        <ol className="list-decimal pl-6">
          <li>An editorial review.</li>
          <li>A policy review with the written uplift test, by someone with that capability.</li>
          <li>A second approval, by a senior editor who did neither of the first two.</li>
          {r.requires_external ? <li>An external review, because it is among the first concepts or highly sensitive.</li> : null}
        </ol>
        <p className="mt-2">Nobody reviews a concept they wrote a part of. Any change makes a new version, which starts again.</p>
      </section>

      <section aria-labelledby="history-title" className="mb-6 max-w-3xl">
        <h2 id="history-title" className="mb-2 text-xl font-semibold">
          History
        </h2>
        {r.reviews.length === 0 ? (
          <p>No reviews yet.</p>
        ) : (
          <ul className="list-disc pl-6" data-testid="concept-reviews">
            {r.reviews.map((x) => (
              <li key={x.id}>
                {REVIEW_STAGE_LABELS[x.stage] ?? x.stage}: {REVIEW_DECISION_LABELS[x.decision] ?? x.decision},{" "}
                {formatLongDate(x.decided_on) ?? x.decided_on}
                {x.by_me ? ", by you" : ""}
                {x.name ? `, ${x.name}, ${x.role ?? ""}` : ""}
                {x.current ? "" : " (earlier version)"}
                {x.notes ? `. ${x.notes}` : ""}
                {x.document ? ` Signed review: ${x.document}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      {r.published_version && r.is_senior ? (
        <details className="mb-4" data-testid="withdraw-concept">
          <summary className="cursor-pointer font-medium">Take it off the site</summary>
          <p className="mt-2 max-w-prose text-sm">Its address will say that it was withdrawn. Its versions and reviews are kept.</p>
          <StudioForm action={withdrawConcept} submitLabel="Withdraw concept" submitClassName={dangerButton} className="mt-2 max-w-2xl">
            <input type="hidden" name="conceptId" value={r.id} />
            <input type="hidden" name="slug" value={r.slug} />
            <TextArea id="withdraw-reason" name="reason" rows={2} label="Why it is withdrawn"
              hint="For the log. Readers see only that it was withdrawn, and when." />
          </StudioForm>
        </details>
      ) : null}

      {canReopen ? (
        <details data-testid="reopen-concept">
          <summary className="cursor-pointer font-medium">Take it back to draft</summary>
          <p className="mt-2 max-w-prose text-sm">Its texts can then change. It needs every review again.</p>
          <StudioForm action={reopenConcept} submitLabel="Back to draft" submitClassName={secondaryButton} className="mt-2 max-w-2xl">
            <input type="hidden" name="conceptId" value={r.id} />
            <TextArea id="reopen-reason" name="reason" rows={2} label="Why" />
          </StudioForm>
        </details>
      ) : null}
    </>
  );
}

/** DNM-13: what changed in the evidence, and who still has to look at it. */
function Evidence({ review: r }: { review: ConceptReview }) {
  const open = openEvidence(r);
  const settled = r.evidence.filter((e) => e.resolved_on);
  return (
    <section aria-labelledby="evidence-title" className="mb-6 max-w-3xl" data-testid="concept-evidence">
      <h2 id="evidence-title" className="mb-2 text-xl font-semibold">
        Changes in the evidence
      </h2>
      {open.length > 0 ? (
        <ul className="mb-4 grid list-none gap-4 p-0">
          {open.map((e) => (
            <li key={e.id} className={card}>
              <p className="mb-2">
                <a href={e.source_url} rel="noopener noreferrer">
                  {e.source_title}
                </a>
                , {formatLongDate(e.raised_on) ?? e.raised_on}:{" "}
                {e.claim
                  ? `a claim about ${e.claim.robot} that rests on this source was retired${e.claim.value ? ` (“${e.claim.value}”)` : ""}.${e.claim.reason ? ` Reason: ${e.claim.reason}` : ""}`
                  : "a newer copy of this source does not contain every quote below."}
              </p>
              {e.elements.length > 0 ? (
                <ul className="mb-3 list-disc pl-6">
                  {e.elements.map((x) => (
                    <li key={`${x.body}|${x.quote}`}>
                      {x.body} Quote: “{x.quote}”
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mb-3">No element of the working copy quotes this source any more.</p>
              )}
              {r.contributor ? (
                <p>You wrote or submitted a part of the concept, so someone else must check this.</p>
              ) : (
                <StudioForm action={settleConceptEvidence} submitLabel="It still holds" submitClassName={secondaryButton} className="max-w-2xl">
                  <input type="hidden" name="conceptId" value={r.id} />
                  <input type="hidden" name="slug" value={r.slug} />
                  <input type="hidden" name="flagId" value={e.id} />
                  <TextArea id={`evidence-${e.id}`} name="note" rows={2} label="Why the concept still holds"
                    hint="Read the source again first. If it no longer holds, take the concept back to draft below." />
                </StudioForm>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {settled.length > 0 ? (
        <ul className="list-disc pl-6">
          {settled.map((e) => (
            <li key={e.id}>
              {e.source_title}: checked {formatLongDate(e.resolved_on ?? "") ?? e.resolved_on}. {e.note}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function PublishForm({ review: r }: { review: ConceptReview }) {
  const first = r.versions === 0;
  return (
    <StudioForm action={publishConcept} submitLabel="Publish concept" className="max-w-2xl" testId="publish-concept">
      <input type="hidden" name="conceptId" value={r.id} />
      <input type="hidden" name="version" value={r.version} />
      <input type="hidden" name="slug" value={r.slug} />
      <input type="hidden" name="first" value={first ? "yes" : "no"} />
      <TextField id="publish-summary" name="summary" label="What changed"
        hint={first ? "Leave it empty for the first version." : "For the log, in 5 to 500 characters."} />
    </StudioForm>
  );
}

function ReviewForm({ review: r }: { review: ConceptReview }) {
  const policy = r.status === "policy_review";
  return (
    <StudioForm action={reviewConcept} submitLabel="Record review" className="max-w-2xl" testId="review-concept">
      <input type="hidden" name="conceptId" value={r.id} />
      <input type="hidden" name="stage" value={r.status} />
      <input type="hidden" name="version" value={r.version} />
      {policy ? (
        <>
          <h3 className="mb-2 font-semibold">Uplift test</h3>
          <p className="mb-3 text-sm">One “Yes” or “Unsure” sends the concept back to draft.</p>
          {UPLIFT_QUESTIONS.map((q) => (
            <RadioGroup key={q.key} id={`review-${q.key}`} name={`answer-${q.key}`} legend={q.text} options={ANSWER_OPTIONS} />
          ))}
        </>
      ) : null}
      <RadioGroup id="review-decision" name="decision" legend="Decision"
        options={[
          { value: "pass", label: r.status === "second_approval" ? "Approve it" : "It passes" },
          { value: "return", label: "Back to draft" },
        ]} />
      <TextArea id="review-notes" name="notes" rows={3} label="Reasons"
        hint={policy ? "Always required: say what you checked and why you decided this." : "Required if it goes back. Say what must change."} />
      <CheckboxField id="review-confirmed" name="confirmed" label="I read every element, perspective, safeguard and science panel, and looked at every image" />
    </StudioForm>
  );
}
