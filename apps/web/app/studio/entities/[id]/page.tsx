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
import { WorkflowPanel } from "../../../../components/studio/WorkflowPanel";
import { CheckboxField, SelectField, TextArea, TextField } from "../../../../components/studio/fields";
import { card, dangerButton, notice, secondaryButton } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import { parseCapabilityClasses, parseCapabilityLinks, type CapabilityClass } from "../../../../lib/studio/capabilities";
import { autonomyText, contextName, type AutonomyAssessment } from "../../../../lib/profile/autonomy";
import { parseAutonomy } from "../../../../lib/profile/autonomy-parse";
import { DISPUTED_LABEL } from "../../../../lib/profile/format";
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
} from "../../../../lib/studio/vocab";
import {
  CLAIM_RESULTS,
  claimCounts,
  claimsByAttention,
  nextToReview,
  worthChecking,
  type ProfileRow,
} from "../../../../lib/studio/workflow";
import { parseStudioModels } from "../../../../lib/models/records";
import { blockingModels } from "../../../../lib/studio/model-blockers";
import { addSourceSnapshot } from "../../sources/actions";
import { APPROVE_ALL_CONFIRM_FIELD, approvableClaimIds } from "../../../../lib/studio/bulk";
import {
  addClaim,
  addReference,
  deleteClaim,
  linkCapability,
  approveAllClaims,
  reviewClaim,
  saveEntity,
  deleteAutonomy,
  saveAutonomy,
  savePlacement,
  setClaimDisputed,
  setClaimRetired,
  reverifyClaim,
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
  "claim-approved": "Claim approved. Claims still waiting come first below.",
  "claims-approved": "All the claims you could review are approved. Once no claim is waiting, the profile can be submitted for review.",
  "claim-rejected": "Claim rejected.",
  "source-added": "Source saved. You can now quote it in a claim.",
  submitted: "Submitted. The automated checks passed; the profile now waits for another editor's review.",
  "checks-failed": "The automated checks found problems. The profile stays in draft: the list below shows what is missing.",
  reviewed: "Review recorded.",
  "review-approved": "Review recorded. The profile is approved and can now be published.",
  "review-moved": "Review recorded. The profile has moved to its next step.",
  "flag-note-changed": "Note for readers saved. It is part of the version that is reviewed and published next.",
  "flag-added": "Content-policy flag added. The steps on this page show what it now needs.",
  "flag-cleared": "Content-policy flag cleared. Your reason was recorded.",
  "external-required": "This profile now needs a signed external review before it can be approved.",
  "external-dropped": "This profile no longer needs an external review. Your reason was recorded.",
  "review-returned": "Review recorded. The profile went back to draft with your note.",
  moved: "Profile moved to its next step.",
  returned: "Profile returned to draft.",
  reopened: "Reopened as a draft. Readers keep seeing the published version until the next one is published.",
  "correction-logged": "Correction logged. It becomes public when the next version is published.",
  "claim-retired": "Claim retired from the next version. Readers still see it in the published version until then.",
  "claim-reverified": "Claim re-verified. Readers see the new date when the next version is reviewed and published.",
  "claim-kept": "Claim kept in the next version.",
  "claim-disputed":
    "Claim marked as a disputed allegation. The profile now needs a signed review by someone outside the team before it can be approved.",
  "claim-undisputed":
    "Disputed mark removed. The external review stays required until a senior editor drops it, with a reason, at the top of this page.",
  "model-dropped": "Draft 3D model dropped. The profile can be published without it.",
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

  const [entityResult, sourcesResult, classesResult, linksResult, placementResult, autonomyResult, listResult, modelsResult] = await Promise.all([
    ctx.supabase.rpc("studio_entity", { p_id: id }),
    ctx.supabase.rpc("studio_sources"),
    ctx.supabase.rpc("studio_capability_nodes"),
    ctx.supabase.rpc("studio_claim_capabilities", { p_entity_id: id }),
    ctx.supabase.rpc("studio_entity_placement", { p_id: id }),
    ctx.supabase.rpc("studio_autonomy", { p_entity_id: id }),
    ctx.supabase.rpc("studio_entities"),
    ctx.supabase.rpc("studio_models"),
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
  const claimMessage = done !== undefined && CLAIM_RESULTS.has(done);
  const approvable = locked ? [] : approvableClaimIds(data.claims);
  const inReview = ["editorial_review", "policy_review", "second_approval", "approved"].includes(e.status);
  const inCategory = placement.categories.length > 0 || placement.bodyForm === "humanoid";
  // A failed read must not look like a gap in the profile.
  const checks =
    placementResult.error || linksResult.error ? [] : worthChecking(data, { inCategory, capabilityLinks });
  const queue = nextToReview(Array.isArray(listResult.data) ? (listResult.data as ProfileRow[]) : [], {
    id: e.id,
    name: e.canonical_name,
  });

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
      {doneMessage && !claimMessage ? (
        <p role="status" className={notice} data-testid="done-message">
          {doneMessage}
        </p>
      ) : null}

      <WorkflowPanel data={data} grants={ctx.grants} canWithdraw={canWithdraw} worthChecking={checks}
        models={blockingModels(parseStudioModels(modelsResult.data), e.id)} />

      {queue ? (
        <p className="mb-6 text-sm" data-testid="next-to-review">
          {queue.count === 1 ? "1 other profile needs" : `${queue.count} other profiles need`} a review. Next:{" "}
          <Link href={`/studio/entities/${queue.next.id}`}>{queue.next.canonical_name}</Link>
        </p>
      ) : null}

      <nav aria-label="On this page" className="mb-10">
        <ul className="flex flex-wrap gap-4 text-sm">
          {[
            ["claims", "Claims"],
            ...(locked ? [] : [["source", "Record a source"]]),
            ["autonomy", "Autonomy"],
            ["placement", "Where it appears"],
            ["details", "Profile details"],
            ["history", "History"],
          ].map(([anchor, label]) => (
            <li key={anchor}>
              <a href={`#${anchor}`}>{label}</a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="claims" aria-labelledby="claims-title" className="mb-10 scroll-mt-20">
        <h2 id="claims-title" className="mb-2 text-2xl font-semibold">
          Claims ({data.claims.length})
        </h2>
        <p className="mb-4 max-w-prose text-ink-secondary">
          Each claim needs a word-for-word quote from a source, and another editor must approve it.
          Only approved claims are published.
        </p>
        {doneMessage && claimMessage ? (
          <p role="status" className={notice} data-testid="done-message">
            {doneMessage}
          </p>
        ) : null}
        <ClaimSummary data={data} />
        {inReview ? <CancelsReviews /> : null}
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
          {claimsByAttention(data.claims).map((c) => (
            <ClaimCard
              key={c.id}
              claim={c}
              entityId={e.id}
              sources={sources}
              locked={locked}
              disputed={data.gate.disputed_claims.includes(c.id)}
              disputable={e.status === "draft"}
              canClearDispute={canWithdraw}
              capabilityClasses={capabilityClasses}
              capabilityClass={capabilityLinks[c.id] ?? null}
            />
          ))}
        </ul>
        {!locked ? <AddClaim entityId={e.id} /> : null}
      </section>

      {!locked ? (
        <section id="source" aria-labelledby="new-source-title" className="mb-10 scroll-mt-20">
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

      <section id="placement" aria-labelledby="placement-title" className="mb-10 scroll-mt-20" data-testid="placement">
        <h2 id="placement-title" className="mb-2 text-2xl font-semibold">
          Where this robot appears
        </h2>
        <p className="mb-4 max-w-prose text-ink-secondary">
          Readers find the published profile under these categories on the Robotics Universe page. Like every other detail,
          a change is reviewed and approved before it is published.
        </p>
        {!inCategory ? (
          <p className={notice} data-testid="placement-missing">
            This profile is in no category, so readers browsing a category won’t find it. Choose at least one category.
          </p>
        ) : null}
        {published ? (
          <p className={notice}>To change the placement of a published profile, reopen it with “Update this profile” at the top of this page.</p>
        ) : null}
        {inReview ? <CancelsReviews /> : null}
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

      <section id="details" aria-labelledby="details-title" className="mb-10 scroll-mt-20">
        <h2 id="details-title" className="mb-2 text-2xl font-semibold">
          Profile details
        </h2>
        {published ? (
          <p className={notice}>This profile is published, so its details are locked. To change them, use “Update this profile” at the top of this page.</p>
        ) : null}
        {withdrawn ? <p className={notice}>This profile was withdrawn and cannot be changed.</p> : null}
        {inReview ? <CancelsReviews /> : null}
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

/** How many claims wait, are approved, and so on, in one line. */
function ClaimSummary({ data }: { data: StudioEntity }) {
  const n = claimCounts(data.claims);
  const parts = [
    n.pending > 0 ? `${n.pending} waiting for review${n.forMe > 0 ? ` (${n.forMe} you can review)` : ""}` : null,
    n.withoutQuote > 0 ? `${n.withoutQuote} without a checked quote` : null,
    n.approved > 0 ? `${n.approved} approved` : null,
    n.rejected > 0 ? `${n.rejected} rejected, not published` : null,
    n.retired > 0 ? `${n.retired} retired from the next version` : null,
  ].filter((p) => p !== null);
  if (parts.length === 0) return null;
  return (
    <p className="mb-4 font-medium" data-testid="claim-summary">
      {parts.join(" · ")}
      {n.pending === 0 && data.entity.status === "draft" ? (
        <>
          {" · "}
          <a href="#workflow">Back to the next step</a>
        </>
      ) : null}
    </p>
  );
}

function CancelsReviews() {
  return (
    <p className={notice} data-testid="cancels-reviews">
      This profile is being reviewed. A change here cancels the reviews of this version, so it has to be reviewed again.
    </p>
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
  disputed,
  disputable,
  canClearDispute,
  capabilityClasses,
  capabilityClass,
}: {
  claim: StudioClaim;
  entityId: string;
  sources: StudioSource[];
  locked: boolean;
  disputed: boolean;
  /** The mark changes the version, so it changes only while the profile is a draft. */
  disputable: boolean;
  canClearDispute: boolean;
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

      {disputed ? (
        <p className="mb-2 max-w-prose" data-testid="claim-disputed">
          <strong>{DISPUTED_LABEL}.</strong>{" "}
          {typeof claim.qualifiers_json?.dispute_note === "string"
            ? `Readers also see: ${claim.qualifiers_json.dispute_note}`
            : "It has no note yet. Write what the other side says."}
        </p>
      ) : null}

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

      {disputable && claim.rank !== "deprecated" && claim.status !== "superseded" ? (
        <DisputeControl claim={claim} entityId={entityId} disputed={disputed} canClear={canClearDispute} />
      ) : null}

      {editable ? (
        <details className="mt-2">
          <summary className="cursor-pointer font-medium">Delete this claim</summary>
          <StudioForm action={deleteClaim} submitLabel="Delete claim" submitClassName={dangerButton} className="mt-2">
            <input type="hidden" name="entityId" value={entityId} />
            <input type="hidden" name="claimId" value={claim.id} />
            <p className="text-sm">This deletes the claim and its quotes. It cannot be undone.</p>
          </StudioForm>
        </details>
      ) : null}
    </li>
  );
}

/** EVD-07: an allegation that someone contests is published with that label and their answer. */
function DisputeControl({
  claim,
  entityId,
  disputed,
  canClear,
}: {
  claim: StudioClaim;
  entityId: string;
  disputed: boolean;
  canClear: boolean;
}) {
  const note = claim.qualifiers_json?.dispute_note;
  return (
    <>
      <details className="mt-2" data-testid="dispute-claim">
        <summary className="cursor-pointer font-medium">
          {disputed ? "Change what the other side says" : "Mark as a disputed allegation"}
        </summary>
        <StudioForm action={setClaimDisputed} submitLabel={disputed ? "Save" : "Mark as disputed"}
          submitClassName={secondaryButton} className="mt-2 max-w-2xl">
          <input type="hidden" name="entityId" value={entityId} />
          <input type="hidden" name="claimId" value={claim.id} />
          <input type="hidden" name="disputed" value="yes" />
          <p className="mb-2 text-sm">
            For a claim that accuses someone or that someone contests. Readers see “{DISPUTED_LABEL}” above it. The profile
            then needs a signed review by someone outside the team, such as a media lawyer, before it can be approved.
          </p>
          <TextArea id={`dispute-note-${claim.id}`} name="note" rows={3} label="Who disputes it, and what they say"
            defaultValue={typeof note === "string" ? note : ""}
            hint="Readers see this. If you asked and got no answer, say so and when. Name companies or roles, never private individuals. 20 to 500 characters." />
        </StudioForm>
      </details>
      {disputed && canClear ? (
        <details className="mt-2" data-testid="undispute-claim">
          <summary className="cursor-pointer font-medium">Remove the disputed mark</summary>
          <StudioForm action={setClaimDisputed} submitLabel="Remove the mark" submitClassName={secondaryButton} className="mt-2 max-w-2xl">
            <input type="hidden" name="entityId" value={entityId} />
            <input type="hidden" name="claimId" value={claim.id} />
            <input type="hidden" name="disputed" value="no" />
            <p className="text-sm">
              Only when nobody contests the claim any more, or the mark was a mistake. Someone other than the claim&apos;s
              writer must do this, and the claim is reviewed again.
            </p>
          </StudioForm>
        </details>
      ) : null}
    </>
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
    <section id="autonomy" aria-labelledby="autonomy-title" className="mb-10 scroll-mt-20" data-testid="autonomy">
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
                <details className="mt-2">
                  <summary className="cursor-pointer font-medium">Delete this assessment</summary>
                  <StudioForm action={deleteAutonomy} submitLabel="Delete assessment" submitClassName={dangerButton} className="mt-2">
                    <input type="hidden" name="entityId" value={entityId} />
                    <input type="hidden" name="assessmentId" value={a.id} />
                    <p className="text-sm">It cannot be undone.</p>
                  </StudioForm>
                </details>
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
    <section id="history" aria-labelledby="history-title" className="mb-10 scroll-mt-20">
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
