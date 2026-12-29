import type { Metadata } from "next";
import Link from "next/link";
import { formatLongDate } from "@platform/ui";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { RadioGroup, SelectField, TextArea, TextField } from "../../../components/studio/fields";
import { card, notice, secondaryButton } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { CONCEPT_STATUS_LABELS, HAZARD_OPTIONS, parseConcepts, type Concept } from "../../../lib/studio/concepts";
import { decideConcept, proposeConcept } from "./actions";

export const metadata: Metadata = { title: "Concepts · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  proposed: "Proposal saved. The editorial lead decides whether it can be drafted.",
  approved: "Approved. The concept can now be drafted.",
  rejected: "Rejected. The proposer can revise it and propose it again.",
};

/** STU-08: proposals for speculative concepts, and the decision that must come before any draft. */
export default async function ConceptsPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const ctx = await requireStudio("/studio/concepts");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Concepts" />;
  const { done } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_concepts");
  const list = error ? null : parseConcepts(data);

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/concepts">
      <h1 className="mb-2 text-3xl font-semibold">Concepts</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Fictional concepts for <Link href="/dreams-nightmares">Dreams &amp; Nightmares</Link>. Each one starts as a proposal, and
        nobody can draft it before the editorial lead approves the idea. Readers see nothing on this page.
      </p>
      {done && DONE[done] ? (
        <p className={`${notice} mb-6`} role="status">
          {DONE[done]}
        </p>
      ) : null}
      {list === null ? (
        <p className={notice}>The concepts could not be loaded. Reload the page to try again.</p>
      ) : (
        <>
          {list.concepts.length === 0 ? <p className="mb-8">No concept has been proposed yet.</p> : null}
          <ul className="mb-8 grid max-w-3xl gap-4" data-testid="concepts">
            {list.concepts.map((c) => (
              <li key={c.id} className={card}>
                <ConceptItem concept={c} canDecide={list.canDecide} />
              </li>
            ))}
          </ul>
          <section aria-labelledby="propose-title">
            <h2 id="propose-title" className="mb-2 text-2xl font-semibold">
              Propose a concept
            </h2>
            <ProposalForm />
          </section>
        </>
      )}
    </StudioChrome>
  );
}

function ConceptItem({ concept: c, canDecide }: { concept: Concept; canDecide: boolean }) {
  const waiting = c.status === "proposal";
  return (
    <article aria-labelledby={`${c.id}-title`}>
      <h2 id={`${c.id}-title`} className="text-xl font-semibold">
        {c.code_name}
      </h2>
      <p className="mb-2 text-sm text-ink-secondary">
        {CONCEPT_STATUS_LABELS[c.status] ?? c.status} · proposed {formatLongDate(c.proposed_on) ?? c.proposed_on} · sensitivity:{" "}
        {c.hazard}
      </p>
      <p className="mb-2 max-w-prose">{c.premise}</p>
      <p className="mb-3 max-w-prose">
        <strong>Why:</strong> {c.rationale}
      </p>
      {c.decisions.length > 0 ? (
        <ul className="mb-3 list-disc pl-6">
          {c.decisions.map((d) => (
            <li key={d.id}>
              {d.decision === "accept" ? "Approved" : "Rejected"} by {d.by_me ? "you" : "the editorial lead"},{" "}
              {formatLongDate(d.decided_on) ?? d.decided_on}: {d.notes}
            </li>
          ))}
        </ul>
      ) : null}
      {c.status !== "proposal" && c.status !== "rejected" ? (
        <p className="mb-3">
          <Link href={`/studio/concepts/${c.id}`}>{c.status === "draft" ? "Work on its elements" : "Read it"}</Link>
          {" · "}
          <Link href={`/studio/concepts/${c.id}/review`}>Review and approval</Link>
        </p>
      ) : null}
      {waiting && canDecide && !c.mine ? <DecisionForm concept={c} /> : null}
      {waiting && canDecide && c.mine ? (
        <p className="mb-3">You proposed or changed this, so another editorial lead must decide.</p>
      ) : null}
      {waiting || c.status === "rejected" ? (
        <details>
          <summary className="cursor-pointer font-medium">{waiting ? "Change this proposal" : "Revise and propose again"}</summary>
          <div className="mt-3">
            <ProposalForm concept={c} />
          </div>
        </details>
      ) : null}
    </article>
  );
}

function DecisionForm({ concept: c }: { concept: Concept }) {
  return (
    <StudioForm action={decideConcept} submitLabel="Record decision" className="mb-4 max-w-2xl" testId="decide-concept">
      <input type="hidden" name="conceptId" value={c.id} />
      <input type="hidden" name="version" value={c.version} />
      <RadioGroup id={`${c.id}-decision`} name="decision" legend="Decision"
        options={[
          { value: "accept", label: "Approve: it can be drafted" },
          { value: "reject", label: "Reject" },
        ]} />
      <SelectField id={`${c.id}-decided-hazard`} name="hazard" label="Sensitivity" defaultValue={c.hazard} options={HAZARD_OPTIONS} />
      <TextArea id={`${c.id}-notes`} name="notes" rows={2} label="Reason for your decision" />
    </StudioForm>
  );
}

function ProposalForm({ concept: c }: { concept?: Concept }) {
  const key = c?.id ?? "new";
  return (
    <StudioForm action={proposeConcept} submitLabel={c ? "Propose this version" : "Propose concept"} className="max-w-2xl"
      testId={c ? "revise-concept" : "propose-concept"} {...(c ? { submitClassName: secondaryButton } : {})}>
      {c ? <input type="hidden" name="conceptId" value={c.id} /> : null}
      <TextField id={`${key}-code_name`} name="code_name" label="Code name" defaultValue={c?.code_name}
        hint="An invented name, never that of a real product or programme." />
      <TextArea id={`${key}-premise`} name="premise" rows={5} label="Premise" defaultValue={c?.premise}
        hint="At most 150 words. “FICTIONAL.” is added at the start. Write about ideas and consequences, never about how to build, disable or misuse a machine." />
      <SelectField id={`${key}-hazard`} name="hazard" label="Sensitivity" placeholder="Choose one" defaultValue={c?.hazard}
        hint="The editorial lead confirms or changes it." options={HAZARD_OPTIONS} />
      <TextArea id={`${key}-rationale`} name="rationale" rows={3} label="Why it is worth doing" defaultValue={c?.rationale}
        hint="What readers would learn from it." />
    </StudioForm>
  );
}
