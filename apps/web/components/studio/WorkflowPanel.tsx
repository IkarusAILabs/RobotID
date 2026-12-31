import Link from "next/link";
import type { ReactNode } from "react";
import {
  dropDraftModel,
  logCorrection,
  moveEntity,
  publishEntity,
  reopenEntity,
  reviewEntity,
  withdrawEntity,
} from "../../app/studio/entities/actions";
import type { StaffGrant } from "../../lib/auth/staff";
import type { BlockingModel } from "../../lib/studio/model-blockers";
import type { StudioEntity } from "../../lib/studio/parse";
import { REVIEW_STAGE_LABELS, checkFailureMessage } from "../../lib/studio/vocab";
import {
  claimCounts,
  nextStep,
  nextTransition,
  otherFailures,
  stagePassed,
  submitChecks,
  workflowSteps,
  type NextStep,
  type WorkflowStep,
} from "../../lib/studio/workflow";
import { card, dangerButton, notice, secondaryButton } from "../ui-classes";
import { ExternalRequirement, ExternalReviews, RecordExternalReview } from "./ExternalReview";
import { ChangePolicyFlag, ChangeReaderNote, PolicyFlags, flagChoices } from "./PolicyFlags";
import { StudioForm } from "./StudioForm";
import { RadioGroup, TextArea, TextField } from "./fields";

const TURN: Record<NextStep["turn"], string | null> = {
  you: "You can do this now",
  other: "Waiting for someone else",
  none: null,
};

/**
 * Where a profile is, whose turn it is, and the one thing to do next. Rarer actions (return to
 * draft, correct, withdraw) sit below under "Other actions". lib/studio/workflow.ts decides what
 * to show; the database decides what is allowed.
 */
export function WorkflowPanel({
  data,
  grants,
  canWithdraw,
  worthChecking,
  models,
}: {
  data: StudioEntity;
  grants: readonly StaffGrant[];
  canWithdraw: boolean;
  worthChecking: readonly string[];
  /** 3D models that stop this profile from being published. */
  models: readonly BlockingModel[];
}) {
  const e = data.entity;
  const next = nextStep(data, grants, models.length > 0);
  const turn = TURN[next.turn];
  const closed = e.status === "published" || e.status === "withdrawn";
  const nextVersion = !closed && e.live_version_no != null;
  const canReturn = ["editorial_review", "policy_review", "second_approval", "approved"].includes(e.status);
  const flags = flagChoices(data.gate.policy_flags);
  // The note for readers is part of the version, so it cannot change while one is being reviewed.
  const canNote = e.status === "draft" || e.status === "published";
  const addable = flags.add.filter((c) => c !== "content_note" || canNote);
  const noteFlag = data.gate.policy_flags.find((f) => f.flag === "content_note" && !f.cleared_on);
  const canLoosen = e.created_by_me !== true && grants.some((g) => g.role === "senior_editor" || g.role === "admin");
  const others = [
    canReturn && next.code !== "changed" && next.code !== "external_failed" ? <ReturnToDraft key="return" entityId={e.id} /> : null,
    !closed && data.gate.disputed_claims.length === 0 && (!data.gate.requires_external || canLoosen) ? (
      <ExternalRequirement key="external" entityId={e.id} required={data.gate.requires_external} />
    ) : null,
    e.status !== "withdrawn" && addable.length > 0 ? <ChangePolicyFlag key="flag-add" entity={e} codes={addable} set /> : null,
    canNote && noteFlag ? <ChangeReaderNote key="flag-note" entity={e} note={noteFlag.reader_note ?? null} /> : null,
    e.status === "draft" && canLoosen && flags.clear.length > 0 ? (
      <ChangePolicyFlag key="flag-clear" entity={e} codes={flags.clear} set={false} />
    ) : null,
    nextVersion ? <LogCorrection key="correct" entityId={e.id} version={e.live_version_no ?? 1} /> : null,
    canWithdraw && e.status !== "withdrawn" && e.live_version_no != null ? (
      <Withdraw key="withdraw" entityId={e.id} slug={e.slug} />
    ) : null,
  ].filter((x) => x !== null);

  return (
    <section id="workflow" aria-labelledby="workflow-title" className={`${card} mb-6 scroll-mt-20`} data-testid="workflow">
      <h2 id="workflow-title" className="sr-only">
        Workflow
      </h2>
      <Steps steps={workflowSteps(e.status, data.gate)} />

      <div data-testid="next-step">
        {turn ? <p className="text-sm font-semibold text-ink-secondary">{turn}</p> : null}
        <h3 className="mb-1 text-2xl font-semibold">{next.title}</h3>
        <p className="mb-4 max-w-prose">{next.body}</p>
      </div>

      {nextVersion ? (
        <p className={`${notice} mb-4`} data-testid="next-version-note">
          Version {e.live_version_no} is live. These changes are version {(e.live_version_no ?? 0) + 1}: readers keep seeing
          version {e.live_version_no} until version {(e.live_version_no ?? 0) + 1} is reviewed and published. To drop or change a
          published claim, retire it from the next version and add a new claim.
        </p>
      ) : null}

      <StepAction data={data} next={next} />

      {!closed ? <ModelBlockers entityId={e.id} models={models} now={next.code === "finish_model"} /> : null}

      <PolicyFlags flags={data.gate.policy_flags} />

      {!closed ? <ExternalReviews gate={data.gate} /> : null}

      {!closed && worthChecking.length > 0 ? (
        <div className="mt-6" data-testid="worth-checking">
          <h3 className="mb-1 font-semibold">Worth checking before it is published</h3>
          <p className="text-sm text-ink-secondary">These do not stop you.</p>
          <ul className="list-disc pl-6">
            {worthChecking.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {others.length > 0 ? (
        <div className="mt-6 border-t border-subtle pt-4">
          <h3 className="mb-2 font-semibold">Other actions</h3>
          <div className="grid gap-3">{others}</div>
        </div>
      ) : null}
    </section>
  );
}

/** What each unfinished 3D model still needs, who can do it, and the way to publish without it. */
function ModelBlockers({ entityId, models, now }: { entityId: string; models: readonly BlockingModel[]; now: boolean }) {
  if (models.length === 0) return null;
  return (
    <div className={now ? "" : "mt-6"} data-testid="model-blockers">
      <h3 className="mb-1 font-semibold">
        {now ? "What its 3D model needs" : "Its 3D model will stop it from being published"}
      </h3>
      {models.map((m) => (
        <div key={m.id} className="mb-4">
          <ul className="mb-3 list-disc pl-6">
            {m.problems.map((p) => (
              <li key={p.what}>
                {p.what} <strong>{p.mine ? "You can do this:" : "Someone else must do this:"}</strong> {p.fix}{" "}
                <Link href={p.href}>{p.linkLabel}</Link>
              </li>
            ))}
          </ul>
          {m.draft ? (
            <details>
              <summary className="cursor-pointer font-medium">Or publish without this 3D model</summary>
              <p className="mt-2 max-w-prose text-sm">
                Dropping the draft changes nothing for readers, who cannot see it yet. It cannot be undone: to add the
                model later, upload it and its 2D image again under 3D models.
              </p>
              <StudioForm action={dropDraftModel} submitLabel="Drop this draft model" submitClassName={dangerButton} className="mt-2"
                testId="drop-model">
                <input type="hidden" name="entityId" value={entityId} />
                <input type="hidden" name="modelId" value={m.id} />
              </StudioForm>
            </details>
          ) : null}
        </div>
      ))}
    </div>
  );
}

const STATE_TEXT: Record<WorkflowStep["state"], string> = { done: "done", current: "now", upcoming: "to come" };

function Steps({ steps }: { steps: readonly WorkflowStep[] }) {
  if (steps.length === 0) return null;
  return (
    <ol aria-label="Steps to publication" className="mb-6 flex flex-wrap gap-2 text-sm" data-testid="workflow-steps">
      {steps.map((s, i) => (
        <li
          key={s.code}
          aria-current={s.state === "current" ? "step" : undefined}
          className={`flex items-center gap-2 rounded-lg border px-3 py-1 ${
            s.state === "current" ? "border-accent bg-accent-subtle font-semibold" : "border-subtle"
          }`}
        >
          <span aria-hidden="true">{s.state === "done" ? "✓" : i + 1}</span>
          {s.label}
          <span className="sr-only">: {STATE_TEXT[s.state]}</span>
        </li>
      ))}
    </ol>
  );
}

/** The form or link for the next step. Nothing when it is someone else's turn. */
function StepAction({ data, next }: { data: StudioEntity; next: NextStep }): ReactNode {
  const e = data.entity;

  if (e.status === "draft") {
    return (
      <>
        {next.code === "review_claims" || next.code === "add_claims" || next.code === "add_quotes" ? (
          <p className="mb-4">
            <a href="#claims">{next.code === "add_claims" ? "Go to the claims" : "Go to the waiting claims"}</a>
          </p>
        ) : null}
        <SubmitForReview data={data} ready={next.code === "submit"} />
      </>
    );
  }

  switch (next.code) {
    case "review_claims":
      return (
        <p>
          <a href="#claims">Go to the waiting claims</a>
        </p>
      );
    case "changed":
    case "external_failed":
      return <ReturnForm entityId={e.id} main />;
    case "advance": {
      const to = nextTransition(data) ?? "approved";
      const label =
        to === "policy_review" ? "Send to policy review" : to === "second_approval" ? "Send for second approval" : "Approve for publication";
      return (
        <StudioForm action={moveEntity} submitLabel={label} submitName="to" submitValue={to}>
          <input type="hidden" name="entityId" value={e.id} />
        </StudioForm>
      );
    }
    case "editorial":
      return <ReviewForm entityId={e.id} stage="editorial" />;
    case "policy":
      return ["policy", "uplift_test"].map((stage) =>
        stagePassed(data.reviews, stage) ? (
          <p key={stage} className="mb-4">
            {REVIEW_STAGE_LABELS[stage]}: passed for this version.
          </p>
        ) : (
          <ReviewForm key={stage} entityId={e.id} stage={stage} />
        ),
      );
    case "second":
      return <ReviewForm entityId={e.id} stage="second_approval" />;
    case "external":
      return <RecordExternalReview entityId={e.id} />;
    case "publish":
      return <Publish data={data} />;
    case "live":
      return <Live data={data} />;
    default:
      return null;
  }
}

function SubmitForReview({ data, ready }: { data: StudioEntity; ready: boolean }) {
  const checks = submitChecks(data);
  const last = data.last_checks?.decision === "fail" ? (data.last_checks.failures ?? []) : [];
  const others = otherFailures(last, checks);
  return (
    <>
      <div className="mb-4" data-testid="submit-checks">
        <h3 className="mb-1 font-semibold">Before it can be submitted</h3>
        <ul className="grid gap-1">
          {checks.map((c) => (
            <li key={c.code}>
              <span aria-hidden="true">{c.ok ? "✓" : "○"}</span> <strong>{c.ok ? "Done" : "To do"}:</strong>{" "}
              {c.ok ? c.label : checkFailureMessage(c.code)}
            </li>
          ))}
        </ul>
        {others.length > 0 ? (
          <>
            <h3 className="mb-1 mt-4 font-semibold">The last submission also found</h3>
            <ul className="list-disc pl-6">
              {others.map((f) => (
                <li key={f}>{checkFailureMessage(f)}</li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
      <StudioForm
        action={moveEntity}
        submitLabel="Submit for review"
        submitName="to"
        submitValue="automated_checks"
        {...(ready ? {} : { submitClassName: secondaryButton })}
      >
        <input type="hidden" name="entityId" value={data.entity.id} />
      </StudioForm>
    </>
  );
}

function Publish({ data }: { data: StudioEntity }) {
  const e = data.entity;
  const n = claimCounts(data.claims);
  const version = (e.live_version_no ?? 0) + 1;
  return (
    <StudioForm action={publishEntity} submitLabel={`Publish version ${version}`} testId="publish-form" className="max-w-2xl">
      <input type="hidden" name="entityId" value={e.id} />
      <input type="hidden" name="slug" value={e.slug} />
      <p className="mb-4" data-testid="publish-contents">
        It will contain {n.approved} {n.approved === 1 ? "claim" : "claims"}
        {n.retired > 0 ? `, and leaves out ${n.retired} retired since version ${e.live_version_no ?? 1}` : ""}, at{" "}
        <strong>/universe/{e.slug}</strong>.
      </p>
      <TextArea id="publish-summary" name="change_summary" rows={2} label="What this version contains"
        hint="Shown in the version history, e.g. “First version: payload and deployment.”" />
    </StudioForm>
  );
}

function Live({ data }: { data: StudioEntity }) {
  const e = data.entity;
  return (
    <>
      <p className="max-w-prose">
        Readers see version {e.live_version_no ?? data.versions[0]?.version_no ?? 1} at{" "}
        <Link href={`/universe/${e.slug}`}>/universe/{e.slug}</Link>.
      </p>
      <details className="mt-4" data-testid="update-profile">
        <summary className="cursor-pointer font-medium">Update this profile</summary>
        <p className="mt-2 max-w-prose text-sm">
          Reopens the profile as a draft for its next version. Readers keep seeing the published version until the
          next one has been reviewed and published.
        </p>
        <StudioForm action={reopenEntity} submitLabel="Reopen as a draft" className="mt-2 max-w-2xl" testId="reopen-form">
          <input type="hidden" name="entityId" value={e.id} />
          <TextField id="reopen-note" name="note" label="What this update is for"
            hint="For editors, e.g. “New deployment evidence” or “Payload was misread”." />
          <TextArea id="reopen-correction" name="correction" rows={2} label="If the published version was wrong: the public correction (optional)"
            hint="Shown in the public corrections log when the next version is published, e.g. “The payload was given as 12 kg; the maker’s data sheet says 15 kg.”" />
        </StudioForm>
      </details>
    </>
  );
}

function ReturnToDraft({ entityId }: { entityId: string }) {
  return (
    <details>
      <summary className="cursor-pointer font-medium">Return to draft</summary>
      <ReturnForm entityId={entityId} />
    </details>
  );
}

function ReturnForm({ entityId, main = false }: { entityId: string; main?: boolean }) {
  return (
    <StudioForm action={moveEntity} submitLabel="Return to draft" submitName="to" submitValue="draft"
      {...(main ? {} : { submitClassName: secondaryButton })} className="mt-2 max-w-2xl" testId="return-form">
      <input type="hidden" name="entityId" value={entityId} />
      <TextField id="return-note" name="note" label="Why it goes back to draft" />
    </StudioForm>
  );
}

function LogCorrection({ entityId, version }: { entityId: string; version: number }) {
  return (
    <details>
      <summary className="cursor-pointer font-medium">Log a correction to version {version}</summary>
      <StudioForm action={logCorrection} submitLabel="Log correction" className="mt-2 max-w-2xl" testId="correction-form">
        <input type="hidden" name="entityId" value={entityId} />
        <TextArea id="correction-summary" name="summary" rows={2} label="What was wrong, as readers will see it"
          hint="Public when the next version is published." />
      </StudioForm>
    </details>
  );
}

function Withdraw({ entityId, slug }: { entityId: string; slug: string }) {
  return (
    <details data-testid="withdraw-profile">
      <summary className="cursor-pointer font-medium">Withdraw from the public site</summary>
      <p className="mt-2 max-w-prose text-sm">
        For a profile that should not be public at all (for example a duplicate, or one that breaks the content
        policy). It leaves the site at once, the reason is logged publicly, and it cannot be undone or edited.
        To fix an error, update the profile instead.
      </p>
      <StudioForm action={withdrawEntity} submitLabel="Withdraw profile" submitClassName={dangerButton} className="mt-2 max-w-2xl">
        <input type="hidden" name="entityId" value={entityId} />
        <input type="hidden" name="slug" value={slug} />
        <TextArea id="withdraw-reason" name="reason" rows={2} label="Public reason for withdrawing" />
        <div className="mb-4 flex items-center gap-2">
          <input type="checkbox" id="withdraw-confirm" name="confirm" value="yes" className="h-5 w-5" />
          <label htmlFor="withdraw-confirm">Yes, take this profile off the public site now</label>
        </div>
      </StudioForm>
    </details>
  );
}

const STAGE_DECISIONS: Record<string, { value: string; label: string }[]> = {
  editorial: [
    { value: "accept", label: "Accept: the claims, quotes and wording are right" },
    { value: "changes_requested", label: "Request changes (back to draft)" },
    { value: "reject", label: "Reject (back to draft)" },
  ],
  policy: [
    { value: "pass", label: "Pass" },
    { value: "fail", label: "Fail (back to draft)" },
    { value: "unsure", label: "Unsure (back to draft)" },
  ],
  uplift_test: [
    { value: "pass", label: "Pass: no meaningful uplift to harm" },
    { value: "fail", label: "Fail (back to draft)" },
    { value: "unsure", label: "Unsure (back to draft)" },
  ],
  second_approval: [
    { value: "accept", label: "Give the second approval" },
    { value: "reject", label: "Reject (back to draft)" },
  ],
};

function ReviewForm({ entityId, stage }: { entityId: string; stage: string }) {
  const title = REVIEW_STAGE_LABELS[stage] ?? stage;
  return (
    <StudioForm action={reviewEntity} submitLabel={`Record ${title.toLowerCase()}`} className="mb-4 max-w-2xl" testId={`review-${stage}`}>
      <h3 className="mb-2 text-lg font-semibold">{title}</h3>
      <input type="hidden" name="entityId" value={entityId} />
      <input type="hidden" name="stage" value={stage} />
      {stage === "editorial" ? (
        <fieldset className="mb-4">
          <legend className="mb-1 font-medium">Checked</legend>
          {[
            { key: "quotes_match_sources", label: "Every quote matches its source" },
            { key: "labels_correct", label: "Evidence classes and confidence are right" },
            { key: "neutral_wording", label: "The summary is neutral and accurate" },
          ].map((c) => (
            <div key={c.key} className="flex items-center gap-2 py-1">
              <input type="checkbox" id={`chk-${stage}-${c.key}`} name="checklist" value={c.key} className="h-5 w-5" />
              <label htmlFor={`chk-${stage}-${c.key}`}>{c.label}</label>
            </div>
          ))}
        </fieldset>
      ) : null}
      <RadioGroup id={`review-${stage}-decision`} name="decision" legend="Decision" options={STAGE_DECISIONS[stage] ?? []} />
      <TextArea id={`review-${stage}-notes`} name="notes" rows={2} label="Notes"
        hint="Required unless you accept or pass. Say what must change." />
    </StudioForm>
  );
}

