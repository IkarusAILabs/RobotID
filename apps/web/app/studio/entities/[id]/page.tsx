import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EvidenceClassChip } from "@platform/ui";
import { EntityFields } from "../../../../components/studio/EntityFields";
import { AutonomyFields } from "../../../../components/studio/AutonomyFields";
import { PlacementFields } from "../../../../components/studio/PlacementFields";
import { SourceFields } from "../../../../components/studio/SourceFields";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { CheckboxField, RadioGroup, SelectField, TextArea, TextField } from "../../../../components/studio/fields";
import { card, dangerButton, notice, secondaryButton } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import { parseCapabilityClasses, parseCapabilityLinks, type CapabilityClass } from "../../../../lib/studio/capabilities";
import { autonomyText, contextName, type AutonomyAssessment } from "../../../../lib/profile/autonomy";
import { parseAutonomy } from "../../../../lib/profile/autonomy-parse";
import { PROPERTY_OPTIONS, propertyLabel } from "../../../../lib/profile/properties";
import { WORK_TASK_GROUPS, workTaskGroupName } from "../../../../lib/readiness/work";
import {
  UUID_PATTERN,
  parseStudioEntity,
  parseStudioSources,
  snapshotOptionLabel,
  type StudioClaim,
  type StudioEntity,
  type StudioSource,
} from "../../../../lib/studio/parse";
import {
  CAPABILITY_STATUS_OPTIONS,
  CLAIM_STATUS_LABELS,
  CONFIDENCE_OPTIONS,
  EVIDENCE_CLASS_OPTIONS,
  REVIEW_DECISION_LABELS,
  REVIEW_STAGE_LABELS,
  WORKFLOW_STATUS_LABELS,
  checkFailureMessage,
} from "../../../../lib/studio/vocab";
import { addSourceSnapshot } from "../../sources/actions";
import { APPROVE_ALL_CONFIRM_FIELD, approvableClaimIds } from "../../../../lib/studio/bulk";
import {
  addClaim,
  addReference,
  deleteClaim,
  linkCapability,
  logCorrection,
  moveEntity,
  publishEntity,
  reopenEntity,
  approveAllClaims,
  reviewClaim,
  reviewEntity,
  saveEntity,
  deleteAutonomy,
  saveAutonomy,
  savePlacement,
  setClaimRetired,
  reverifyClaim,
  withdrawEntity,
} from "../actions";

export const metadata: Metadata = { title: "Profile · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  created: "Draft profile created. Next, record a source and add claims that quote it.",
  imported:
    "Draft profile imported, with its source and claims; every quote was checked against the text you pasted. Another editor now reviews each claim.",
  saved: "Profile details saved.",
  "placement-saved": "Placement saved. Readers see it once this version is reviewed, approved and published.",
  "autonomy-saved": "Autonomy assessment saved. Readers see it once this version is reviewed, approved and published.",
  "autonomy-deleted": "Autonomy assessment deleted.",
  "claim-added": "Claim added. Add a quote from a source, then ask another editor to review it.",
  "claim-deleted": "Claim deleted.",
  "capability-linked": "Capability class saved. The robot appears under it on the Connections page once this version is published.",
  "quote-added": "Quote added and checked against the source.",
  "claim-approved": "Claim approved.",
  "claims-approved": "All the claims you could review are approved. When every claim is approved, the author submits the profile for review.",
  "claim-rejected": "Claim rejected.",
  "source-added": "Source saved. You can now quote it in a claim.",
  submitted: "Submitted. The automated checks passed; the profile now waits for another editor's review.",
  "checks-failed": "The automated checks found problems. The profile stays in draft: see the list under Workflow.",
  reviewed: "Review recorded.",
  moved: "Profile moved to its next step.",
  returned: "Profile returned to draft.",
  reopened: "Reopened as a draft. Readers keep seeing the published version until the next one is published.",
  "correction-logged": "Correction logged. It becomes public when the next version is published.",
  "claim-retired": "Claim retired from the next version. Readers still see it in the published version until then.",
  "claim-reverified": "Claim re-verified. Readers see the new date when the next version is reviewed and published.",
  "claim-kept": "Claim kept in the next version.",
  withdrawn: "Withdrawn. The profile is no longer on the public site, and the withdrawal is in the public corrections log.",
  published: "Published. The public profile is live.",
};

function parseStudioPlacement(raw: unknown): { categories: string[]; bodyForm: string | null } {
  const r = raw && typeof raw === "object" ? (raw as { category_codes?: unknown; body_form?: unknown }) : {};
  const categories = Array.isArray(r.category_codes)
    ? r.category_codes.filter((c): c is string => typeof c === "string")
    : [];
  return { categories, bodyForm: typeof r.body_form === "string" ? r.body_form : null };
}

/** ST-03 entity workspace: details, claims with quotes, review workflow, publication. */
export default async function EntityWorkspace({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string }>;
}) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const ctx = await requireStudio(`/studio/entities/${id}`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Profile" />;
  const { done } = await searchParams;

  const [entityResult, sourcesResult, classesResult, linksResult, placementResult, autonomyResult] = await Promise.all([
    ctx.supabase.rpc("studio_entity", { p_id: id }),
    ctx.supabase.rpc("studio_sources"),
    ctx.supabase.rpc("studio_capability_nodes"),
    ctx.supabase.rpc("studio_claim_capabilities", { p_entity_id: id }),
    ctx.supabase.rpc("studio_entity_placement", { p_id: id }),
    ctx.supabase.rpc("studio_autonomy", { p_entity_id: id }),
  ]);
  const placement = parseStudioPlacement(placementResult.data);
  const autonomy = parseAutonomy(autonomyResult.data);
  const capabilityClasses = parseCapabilityClasses(classesResult.data);
  const capabilityLinks = parseCapabilityLinks(linksResult.data);
  if (!entityResult.error && entityResult.data === null) notFound();
  const data = parseStudioEntity(entityResult.data);
  const sources = parseStudioSources(sourcesResult.data);

  if (!data) {
    return (
      <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/entities">
        <h1 className="mb-4 text-3xl font-semibold">Profile</h1>
        <p className={notice}>The profile could not be loaded. Reload the page to try again.</p>
      </StudioChrome>
    );
  }

  const e = data.entity;
  const published = e.status === "published";
  const withdrawn = e.status === "withdrawn";
  const locked = published || withdrawn;
  const live = !withdrawn && e.live_version_no != null;
  const canWithdraw = ctx.role === "senior_editor" || ctx.role === "admin";
  const doneMessage = done ? DONE[done] : undefined;
  const approvable = locked ? [] : approvableClaimIds(data.claims);

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/entities">
      <p className="mb-2 text-sm">
        <Link href="/studio/entities">All profiles</Link>
      </p>
      <h1 className="mb-1 text-3xl font-semibold">{e.canonical_name}</h1>
      <p className="mb-6 text-ink-secondary" data-testid="entity-status">
        Status: <strong>{WORKFLOW_STATUS_LABELS[e.status] ?? e.status}</strong>
        {live ? (
          <>
            {" · "}
            <Link href={`/universe/${e.slug}`}>View the public profile (version {e.live_version_no})</Link>
          </>
        ) : null}
      </p>
      {doneMessage ? (
        <p role="status" className={notice} data-testid="done-message">
          {doneMessage}
        </p>
      ) : null}

      <WorkflowPanel data={data} canWithdraw={canWithdraw} />

      <section aria-labelledby="claims-title" className="mb-10">
        <h2 id="claims-title" className="mb-2 text-2xl font-semibold">
          Claims ({data.claims.length})
        </h2>
        <p className="mb-4 max-w-prose text-ink-secondary">
          Each claim needs a word-for-word quote from a source, and another editor must approve it.
          Only approved claims are published.
        </p>
        {approvable.length > 1 ? (
          <StudioForm
            action={approveAllClaims}
            submitLabel={`Approve all ${approvable.length} claims`}
            className={`${card} mb-6 max-w-3xl`}
            testId="approve-all-claims"
          >
            <h3 className="mb-1 text-lg font-semibold">Approve all claims in this profile</h3>
            <p className="mb-3 text-ink-secondary">
              For when you have checked them all: open each source, compare every quote below with it,
              and check each value and label. Then approve the {approvable.length} claims waiting for
              your review in one step. Each is recorded as your review. To reject one, use its own
              buttons below instead.
            </p>
            <input type="hidden" name="entityId" value={e.id} />
            {approvable.map((cid) => (
              <input key={cid} type="hidden" name="claimId" value={cid} />
            ))}
            <CheckboxField
              id={APPROVE_ALL_CONFIRM_FIELD}
              name={APPROVE_ALL_CONFIRM_FIELD}
              label={`I compared every quote in these ${approvable.length} claims with its source, and the values and labels are right.`}
            />
          </StudioForm>
        ) : null}
        <ul className="grid gap-4">
          {data.claims.map((c) => (
            <ClaimCard
              key={c.id}
              claim={c}
              entityId={e.id}
              sources={sources}
              locked={locked}
              capabilityClasses={capabilityClasses}
              capabilityClass={capabilityLinks[c.id] ?? null}
            />
          ))}
        </ul>
        {!locked ? <AddClaim entityId={e.id} /> : null}
      </section>

      {!locked ? (
        <section aria-labelledby="new-source-title" className="mb-10">
          <h2 id="new-source-title" className="mb-2 text-2xl font-semibold">
            Record a source
          </h2>
          <details className={card}>
            <summary className="cursor-pointer font-medium">Add a page you read for this profile</summary>
            <StudioForm action={addSourceSnapshot} submitLabel="Save source" className="mt-4 max-w-2xl" testId="inline-source">
              <input type="hidden" name="returnTo" value={e.id} />
              <SourceFields />
            </StudioForm>
          </details>
        </section>
      ) : null}

      <Autonomy data={data} assessments={autonomy} locked={locked} />

      <section aria-labelledby="placement-title" className="mb-10" data-testid="placement">
        <h2 id="placement-title" className="mb-2 text-2xl font-semibold">
          Where this robot appears
        </h2>
        <p className="mb-4 max-w-prose text-ink-secondary">
          Readers find the published profile under these categories on the Robotics Universe page. Like every other detail,
          a change is reviewed and approved before it is published.
        </p>
        {placement.categories.length === 0 && placement.bodyForm !== "humanoid" ? (
          <p className={notice} data-testid="placement-missing">
            This profile is in no category, so readers browsing a category won’t find it. Choose at least one category.
          </p>
        ) : null}
        {published ? (
          <p className={notice}>To change the placement of a published profile, reopen it with “Update this profile” under Workflow.</p>
        ) : null}
        {locked ? (
          <div className="max-w-2xl">
            <PlacementFields categories={placement.categories} bodyForm={placement.bodyForm} disabled />
          </div>
        ) : (
          <StudioForm action={savePlacement} submitLabel="Save placement" className="max-w-2xl" testId="placement-form">
            <input type="hidden" name="entityId" value={e.id} />
            <PlacementFields categories={placement.categories} bodyForm={placement.bodyForm} />
          </StudioForm>
        )}
      </section>

      <section aria-labelledby="details-title" className="mb-10">
        <h2 id="details-title" className="mb-2 text-2xl font-semibold">
          Profile details
        </h2>
        {published ? (
          <p className={notice}>This profile is published, so its details are locked. To change them, use “Update this profile” under Workflow.</p>
        ) : null}
        {withdrawn ? <p className={notice}>This profile was withdrawn and cannot be changed.</p> : null}
        {locked ? (
          <div className="max-w-2xl">
            <EntityFields values={e} disabled />
          </div>
        ) : (
          <StudioForm action={saveEntity} submitLabel="Save details" className="max-w-2xl" testId="entity-details">
            <input type="hidden" name="entityId" value={e.id} />
            <EntityFields values={e} />
          </StudioForm>
        )}
      </section>

      <History data={data} />
    </StudioChrome>
  );
}

function WorkflowPanel({ data, canWithdraw }: { data: StudioEntity; canWithdraw: boolean }) {
  const e = data.entity;
  const g = data.gate;
  const mine = Boolean(e.created_by_me) || data.submitted_by_me;
  const failures = data.last_checks?.decision === "fail" ? (data.last_checks.failures ?? []) : [];

  return (
    <section aria-labelledby="workflow-title" className={`${card} mb-10`} data-testid="workflow">
      <h2 id="workflow-title" className="mb-2 text-2xl font-semibold">
        Workflow
      </h2>

      {e.live_version_no != null && e.status !== "published" && e.status !== "withdrawn" ? (
        <p className={`${notice} mb-4`} data-testid="next-version-note">
          Version {e.live_version_no} is live. These changes are version {e.live_version_no + 1}: readers keep seeing
          version {e.live_version_no} until version {e.live_version_no + 1} is reviewed and published. To drop or change a
          published claim, retire it from the next version and add a new claim.
        </p>
      ) : null}

      {e.status === "draft" ? (
        <>
          <p className="mb-4 max-w-prose">
            When every claim is approved, submit the profile. Automated checks run first; then
            another editor reviews it.
          </p>
          {failures.length > 0 ? (
            <div className="mb-4" data-testid="check-failures">
              <h3 className="mb-1 font-semibold">The last automated checks found:</h3>
              <ul className="list-disc pl-6">
                {failures.map((f) => (
                  <li key={f}>{checkFailureMessage(f)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <StudioForm action={moveEntity} submitLabel="Submit for review" submitName="to" submitValue="automated_checks">
            <input type="hidden" name="entityId" value={e.id} />
          </StudioForm>
        </>
      ) : null}

      {e.status === "editorial_review" ? (
        <>
          <p className="mb-4 max-w-prose">
            Waiting for an editorial review by an editor who did not write or submit this profile.
          </p>
          {mine ? (
            <p className={notice}>You wrote or submitted this profile, so another editor must review it.</p>
          ) : (
            <ReviewForm entityId={e.id} stage="editorial" />
          )}
          {g.editorial_ok ? (
            <StudioForm
              action={moveEntity}
              submitLabel={g.requires_policy ? "Send to policy review" : "Approve for publication"}
              submitName="to"
              submitValue={g.requires_policy ? "policy_review" : "approved"}
              className="mt-4"
            >
              <input type="hidden" name="entityId" value={e.id} />
              <p>The current version has an accepted editorial review.</p>
            </StudioForm>
          ) : null}
        </>
      ) : null}

      {e.status === "policy_review" ? (
        <>
          <p className="mb-4 max-w-prose">
            This profile is flagged as sensitive. A policy reviewer must pass both the policy
            review and the uplift test.
          </p>
          <ReviewForm entityId={e.id} stage="policy" />
          <ReviewForm entityId={e.id} stage="uplift_test" />
          {g.policy_ok ? (
            <StudioForm
              action={moveEntity}
              submitLabel={g.requires_second ? "Send for second approval" : "Approve for publication"}
              submitName="to"
              submitValue={g.requires_second ? "second_approval" : "approved"}
              className="mt-4"
            >
              <input type="hidden" name="entityId" value={e.id} />
            </StudioForm>
          ) : null}
        </>
      ) : null}

      {e.status === "second_approval" ? (
        <>
          <p className="mb-4 max-w-prose">
            A senior editor who has not written or reviewed this profile must give the second approval.
          </p>
          <ReviewForm entityId={e.id} stage="second_approval" />
          {g.second_ok ? (
            <StudioForm action={moveEntity} submitLabel="Approve for publication" submitName="to" submitValue="approved" className="mt-4">
              <input type="hidden" name="entityId" value={e.id} />
            </StudioForm>
          ) : null}
        </>
      ) : null}

      {e.status === "approved" ? (
        <>
          <p className="mb-4 max-w-prose">
            Approved. Publishing creates a permanent, numbered version that readers see.
          </p>
          <StudioForm action={publishEntity} submitLabel="Publish" testId="publish-form">
            <input type="hidden" name="entityId" value={e.id} />
            <input type="hidden" name="slug" value={e.slug} />
            <TextArea id="publish-summary" name="change_summary" rows={2} label="What this version contains"
              hint="Shown in the version history, e.g. “First version: payload and deployment.”" />
          </StudioForm>
        </>
      ) : null}

      {e.status === "published" ? (
        <>
          <p className="max-w-prose">
            Published. Readers see version {e.live_version_no ?? data.versions[0]?.version_no ?? 1} at{" "}
            <Link href={`/universe/${e.slug}`}>/universe/{e.slug}</Link>.
          </p>
          <details className="mt-6" data-testid="update-profile">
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
      ) : null}

      {e.status !== "published" && e.status !== "withdrawn" && e.live_version_no != null ? (
        <details className="mt-6">
          <summary className="cursor-pointer font-medium">Log a correction to version {e.live_version_no}</summary>
          <StudioForm action={logCorrection} submitLabel="Log correction" className="mt-2 max-w-2xl" testId="correction-form">
            <input type="hidden" name="entityId" value={e.id} />
            <TextArea id="correction-summary" name="summary" rows={2} label="What was wrong, as readers will see it"
              hint="Public when the next version is published." />
          </StudioForm>
        </details>
      ) : null}

      {canWithdraw && e.status !== "withdrawn" && e.live_version_no != null ? (
        <details className="mt-6" data-testid="withdraw-profile">
          <summary className="cursor-pointer font-medium">Withdraw from the public site</summary>
          <p className="mt-2 max-w-prose text-sm">
            For a profile that should not be public at all (for example a duplicate, or one that breaks the content
            policy). It leaves the site at once, the reason is logged publicly, and it cannot be undone or edited.
            To fix an error, update the profile instead.
          </p>
          <StudioForm action={withdrawEntity} submitLabel="Withdraw profile" submitClassName={dangerButton} className="mt-2 max-w-2xl">
            <input type="hidden" name="entityId" value={e.id} />
            <input type="hidden" name="slug" value={e.slug} />
            <TextArea id="withdraw-reason" name="reason" rows={2} label="Public reason for withdrawing" />
            <div className="mb-4 flex items-center gap-2">
              <input type="checkbox" id="withdraw-confirm" name="confirm" value="yes" className="h-5 w-5" />
              <label htmlFor="withdraw-confirm">Yes, take this profile off the public site now</label>
            </div>
          </StudioForm>
        </details>
      ) : null}

      {e.status === "withdrawn" ? (
        <p className="max-w-prose">Withdrawn. This profile is no longer on the public site and cannot be changed.</p>
      ) : null}

      {["editorial_review", "policy_review", "second_approval", "approved"].includes(e.status) ? (
        <details className="mt-6">
          <summary className="cursor-pointer font-medium">Return to draft</summary>
          <StudioForm action={moveEntity} submitLabel="Return to draft" submitName="to" submitValue="draft"
            submitClassName={secondaryButton} className="mt-2 max-w-2xl">
            <input type="hidden" name="entityId" value={e.id} />
            <TextField id="return-note" name="note" label="Why it goes back to draft" />
          </StudioForm>
        </details>
      ) : null}
    </section>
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

function CapabilityClassControl({
  claimId,
  entityId,
  locked,
  classes,
  current,
}: {
  claimId: string;
  entityId: string;
  locked: boolean;
  classes: CapabilityClass[];
  current: string | null;
}) {
  const currentName = classes.find((c) => c.slug === current)?.name ?? null;
  return (
    <div className="mb-2 text-sm" data-testid="claim-capability-class">
      <p>
        Capability class (Connections): <strong>{currentName ?? "none yet"}</strong>
      </p>
      {!locked ? (
        <StudioForm action={linkCapability} submitLabel="Save class" className="mt-1 max-w-2xl" testId="link-capability">
          <input type="hidden" name="entityId" value={entityId} />
          <input type="hidden" name="claimId" value={claimId} />
          <SelectField
            id={`capability-class-${claimId}`}
            name="capabilityClass"
            label="Capability class"
            hint="Puts this robot on the Connections page under the class, once the profile is published."
            defaultValue={current ?? ""}
            placeholder="None"
            options={classes.map((c) => ({ value: c.slug, label: c.name }))}
          />
        </StudioForm>
      ) : null}
    </div>
  );
}

function ClaimCard({
  claim,
  entityId,
  sources,
  locked,
  capabilityClasses,
  capabilityClass,
}: {
  claim: StudioClaim;
  entityId: string;
  sources: StudioSource[];
  locked: boolean;
  capabilityClasses: CapabilityClass[];
  capabilityClass: string | null;
}) {
  const editable = !locked && claim.status !== "published" && claim.status !== "superseded";
  const snapshotOptions = sources.flatMap((s) => s.snapshots.map((ss) => ({ value: ss.id, label: snapshotOptionLabel(s, ss) })));
  return (
    <li className={card} data-testid="claim">
      <h3 className="text-lg font-semibold">
        {propertyLabel(claim.property)}: {claim.value_raw_text}
        {claim.unit && !claim.value_raw_text.includes(claim.unit) ? ` ${claim.unit}` : ""}
      </h3>
      <p className="mb-2 flex flex-wrap items-center gap-3 text-sm">
        <EvidenceClassChip evidenceClass={claim.evidence_class} showName />
        <span>Confidence: {claim.confidence_band ?? "not set"}</span>
        <span data-testid="claim-status">
          Status: <strong>{CLAIM_STATUS_LABELS[claim.status] ?? claim.status}</strong>
        </span>
        {claim.last_verified_at ? <span>Last verified: {claim.last_verified_at.slice(0, 10)}</span> : null}
        {claim.reverify_due_at ? (
          <span data-testid="claim-reverify-due">
            {claim.reverify_due_at.slice(0, 10) <= new Date().toISOString().slice(0, 10) ? (
              <strong>Due for re-verification since {claim.reverify_due_at.slice(0, 10)}</strong>
            ) : (
              <>Next check due: {claim.reverify_due_at.slice(0, 10)}</>
            )}
          </span>
        ) : null}
        {typeof claim.qualifiers_json?.task_group === "string" ? (
          <span data-testid="claim-task-group">Kind of work: {workTaskGroupName(claim.qualifiers_json.task_group)}</span>
        ) : null}
      </p>

      {claim.property === "capability" ? (
        <CapabilityClassControl
          claimId={claim.id}
          entityId={entityId}
          locked={locked}
          classes={capabilityClasses}
          current={capabilityClass}
        />
      ) : null}

      {claim.references.length === 0 ? (
        <p className="text-sm">No quote yet. A claim needs a quote before it can be approved.</p>
      ) : (
        <ul className="mb-2 grid gap-2">
          {claim.references.map((r) => (
            <li key={r.id}>
              <blockquote className="border-l-4 border-subtle pl-3">“{r.quote}”</blockquote>
              <p className="text-sm text-ink-secondary">
                {[r.publisher, r.title].filter(Boolean).join(", ") || r.url}
                {r.verified ? " · quote checked against the source" : " · quote NOT found in the source"}
              </p>
            </li>
          ))}
        </ul>
      )}

      {editable ? (
        <details className="mb-2">
          <summary className="cursor-pointer font-medium">Add a quote</summary>
          {snapshotOptions.length === 0 ? (
            <p className="mt-2 text-sm">Record a source first (under “Record a source” below).</p>
          ) : (
            <StudioForm action={addReference} submitLabel="Add quote" className="mt-2 max-w-2xl" testId="add-quote">
              <input type="hidden" name="entityId" value={entityId} />
              <input type="hidden" name="claimId" value={claim.id} />
              <SelectField id={`quote-source-${claim.id}`} name="snapshotId" label="Source" options={snapshotOptions} placeholder="Choose…" />
              <TextArea id={`quote-text-${claim.id}`} name="quote" rows={3} label="Quote"
                hint="Copy the shortest passage that supports the claim, word for word." />
              <TextField id={`quote-locator-${claim.id}`} name="locator" label="Where in the source (optional)" hint="e.g. “Specifications table” or “page 4”." />
            </StudioForm>
          )}
        </details>
      ) : null}

      {claim.status === "proposed" && !locked ? (
        claim.written_by_me ? (
          <p className="text-sm">You wrote or last edited this claim, so another editor must review it.</p>
        ) : (
          <StudioForm action={reviewClaim} submitLabel="Approve claim" submitName="decision" submitValue="accept"
            className="mt-2 max-w-2xl" testId="review-claim"
            extraButtons={
              <button type="submit" name="decision" value="reject" className={secondaryButton}>
                Reject claim
              </button>
            }>
            <input type="hidden" name="entityId" value={entityId} />
            <input type="hidden" name="claimId" value={claim.id} />
            <TextField id={`claim-notes-${claim.id}`} name="notes" label="Reason (needed to reject)" />
          </StudioForm>
        )
      ) : null}

      {claim.status === "published" && !locked ? (
        claim.rank === "deprecated" ? (
          <StudioForm action={setClaimRetired} submitLabel="Keep in the next version" submitName="retire" submitValue="no"
            submitClassName={secondaryButton} className="mt-2" testId="keep-claim">
            <input type="hidden" name="entityId" value={entityId} />
            <input type="hidden" name="claimId" value={claim.id} />
            <p className="text-sm" data-testid="claim-retired">
              Retired from the next version{claim.deprecation_reason ? `: ${claim.deprecation_reason}` : ""}.
            </p>
          </StudioForm>
        ) : (
          <>
          <details className="mt-2">
            <summary className="cursor-pointer font-medium">Mark as re-verified</summary>
            <StudioForm action={reverifyClaim} submitLabel="Mark as re-verified" className="mt-2 max-w-2xl" testId="reverify-claim">
              <input type="hidden" name="entityId" value={entityId} />
              <input type="hidden" name="claimId" value={claim.id} />
              <p className="text-sm mb-2">
                Open the source, check that the quote is still there and still supports the claim. If it does not, retire
                the claim instead and add a new one. Another editor than the claim&apos;s writer must do this.
              </p>
              <TextArea id={`reverify-note-${claim.id}`} name="note" rows={2} label="What you checked"
                hint="e.g. “Maker’s data sheet, December 2026 edition, still says 12 kg.”" />
            </StudioForm>
          </details>
          <details className="mt-2">
            <summary className="cursor-pointer font-medium">Retire from the next version</summary>
            <StudioForm action={setClaimRetired} submitLabel="Retire claim" submitName="retire" submitValue="yes"
              className="mt-2 max-w-2xl" testId="retire-claim">
              <input type="hidden" name="entityId" value={entityId} />
              <input type="hidden" name="claimId" value={claim.id} />
              <TextField id={`retire-reason-${claim.id}`} name="reason" label="Why it leaves the next version"
                hint="e.g. “Misread: the data sheet says 15 kg” or “Out of date”. This note stays in the Studio; readers still see the old value in the profile's version history." />
            </StudioForm>
          </details>
          </>
        )
      ) : null}

      {editable ? (
        <StudioForm action={deleteClaim} submitLabel="Delete claim" submitClassName={dangerButton} className="mt-2">
          <input type="hidden" name="entityId" value={entityId} />
          <input type="hidden" name="claimId" value={claim.id} />
        </StudioForm>
      ) : null}
    </li>
  );
}

function AddClaim({ entityId }: { entityId: string }) {
  return (
    <details className={`${card} mt-4`}>
      <summary className="cursor-pointer font-medium">Add a claim</summary>
      <StudioForm action={addClaim} submitLabel="Add claim" className="mt-4 max-w-2xl" testId="add-claim">
        <input type="hidden" name="entityId" value={entityId} />
        <SelectField id="claim-property" name="property" label="What the claim is about" placeholder="Choose…"
          options={[...PROPERTY_OPTIONS.map((p) => ({ value: p.value, label: p.label })), { value: "other", label: "Something else" }]} />
        <TextField id="claim-property-other" name="property_other" label="If something else: a short name"
          hint="Lower-case letters, numbers and underscores, e.g. arm_reach_m." />
        <TextField id="claim-value" name="value_raw_text" label="Value, as the source states it" hint="e.g. “14 kg” or “Opens doors”." />
        <TextField id="claim-unit" name="unit" label="Unit (optional)" hint="e.g. kg, m, h." />
        <SelectField id="claim-evidence" name="evidence_class" label="Evidence class" placeholder="Choose…"
          options={EVIDENCE_CLASS_OPTIONS.map((o) => ({ value: o.code, label: o.name }))} />
        <SelectField id="claim-confidence" name="confidence" label="Confidence" placeholder="Choose…"
          options={CONFIDENCE_OPTIONS.map((o) => ({ value: o.code, label: o.name }))} />
        <SelectField id="claim-capability-status" name="capability_status" label="For capabilities: status" placeholder="Not a capability"
          options={CAPABILITY_STATUS_OPTIONS.map((o) => ({ value: o.code, label: o.name }))} />
        <SelectField id="claim-task-group" name="task_group" label="Kind of work (optional)" placeholder="None"
          hint="Only when the claim says where the robot is used at work. It puts the claim on the public Work and career page."
          options={WORK_TASK_GROUPS.map((g) => ({ value: g.code, label: g.name }))} />
      </StudioForm>
    </details>
  );
}

/** EVD-05: one assessment per use, reviewed and published with the profile. */
function Autonomy({
  data,
  assessments,
  locked,
}: {
  data: StudioEntity;
  assessments: readonly AutonomyAssessment[];
  locked: boolean;
}) {
  const entityId = data.entity.id;
  const claims = data.claims
    .filter((c) => c.rank !== "deprecated" && c.status !== "rejected")
    .map((c) => ({ id: c.id, label: `${propertyLabel(c.property)}: ${c.value_raw_text}` }));
  return (
    <section aria-labelledby="autonomy-title" className="mb-10" data-testid="autonomy">
      <h2 id="autonomy-title" className="mb-2 text-2xl font-semibold">
        Autonomy and human role
      </h2>
      <p className="mb-4 max-w-prose text-ink-secondary">
        Assess each use separately: how much the robot does by itself there, who supervises it, and which claims show it.{" "}
        <Link href="/methods#autonomy">What each mode means</Link>.
      </p>
      {assessments.length === 0 ? (
        <p className={notice} data-testid="autonomy-missing">
          No assessment yet. Readers see that autonomy has not been assessed.
        </p>
      ) : null}
      <ul className="grid gap-4">
        {assessments.map((a) => (
          <li key={a.id} className={card} data-testid="autonomy-assessment">
            <h3 className="text-lg font-semibold">{contextName(a)}</h3>
            <p>{autonomyText(a)}</p>
            <p className="mt-1">Why: {a.rationale}</p>
            <p className="mt-1 text-sm">
              Evidence: {claims.filter((c) => a.claimIds.includes(c.id)).map((c) => c.label).join("; ") || "no claim chosen"}
            </p>
            {locked ? null : (
              <>
                <details className="mt-2">
                  <summary className="cursor-pointer font-medium">Change this assessment</summary>
                  <StudioForm action={saveAutonomy} submitLabel="Save assessment" className="mt-2 max-w-2xl">
                    <input type="hidden" name="entityId" value={entityId} />
                    <input type="hidden" name="assessmentId" value={a.id} />
                    <AutonomyFields value={a} claims={claims} />
                  </StudioForm>
                </details>
                <StudioForm action={deleteAutonomy} submitLabel="Delete assessment" submitClassName={dangerButton} className="mt-2">
                  <input type="hidden" name="entityId" value={entityId} />
                  <input type="hidden" name="assessmentId" value={a.id} />
                </StudioForm>
              </>
            )}
          </li>
        ))}
      </ul>
      {locked ? null : (
        <details className={`${card} mt-4`}>
          <summary className="cursor-pointer font-medium">Add an assessment</summary>
          <StudioForm action={saveAutonomy} submitLabel="Add assessment" className="mt-4 max-w-2xl" testId="add-autonomy">
            <input type="hidden" name="entityId" value={entityId} />
            <AutonomyFields claims={claims} />
          </StudioForm>
        </details>
      )}
    </section>
  );
}

function History({ data }: { data: StudioEntity }) {
  return (
    <section aria-labelledby="history-title" className="mb-10">
      <h2 id="history-title" className="mb-2 text-2xl font-semibold">
        History
      </h2>
      {data.versions.length > 0 ? (
        <>
          <h3 className="mb-1 text-lg font-semibold">Published versions</h3>
          <ul className="mb-4 list-disc pl-6">
            {data.versions.map((v) => (
              <li key={v.version_no}>
                Version {v.version_no}, {v.created_at.slice(0, 10)}
                {v.change_summary ? `: ${v.change_summary}` : ""}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {data.corrections.length > 0 ? (
        <>
          <h3 className="mb-1 text-lg font-semibold">Corrections</h3>
          <ul className="mb-4 list-disc pl-6" data-testid="studio-corrections">
            {data.corrections.map((c) => (
              <li key={c.id}>
                {c.logged_at.slice(0, 10)}: {c.summary}{" "}
                {c.new_version_no != null
                  ? `(corrects version ${c.corrected_version_no ?? "?"}; public since version ${c.new_version_no})`
                  : `(corrects version ${c.corrected_version_no ?? "?"}; public when the next version is published)`}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <h3 className="mb-1 text-lg font-semibold">Reviews</h3>
      {data.reviews.length === 0 ? <p>No reviews yet.</p> : null}
      <ul className="list-disc pl-6">
        {data.reviews.map((r, i) => (
          <li key={`${r.decided_at}-${i}`}>
            {r.decided_at.slice(0, 10)}: {REVIEW_STAGE_LABELS[r.stage] ?? r.stage} —{" "}
            {REVIEW_DECISION_LABELS[r.decision] ?? r.decision}
            {r.by_me ? " (you)" : ""}
            {r.current ? "" : " · earlier version"}
            {r.notes ? `. ${r.notes}` : ""}
          </li>
        ))}
      </ul>
    </section>
  );
}
