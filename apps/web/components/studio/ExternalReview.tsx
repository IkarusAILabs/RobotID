import { formatLongDate } from "@platform/ui";
import { recordExternalReview, requireExternalReview } from "../../app/studio/entities/actions";
import type { StudioEntity } from "../../lib/studio/parse";
import { secondaryButton } from "../ui-classes";
import { StudioForm } from "./StudioForm";
import { CheckboxField, RadioGroup, TextArea, TextField } from "./fields";

/** STU-14: a signed review by someone outside the team, who has no account here. */

/** Whether one is needed, and what has been recorded so far. Nothing when it never came up. */
export function ExternalReviews({ gate }: { gate: StudioEntity["gate"] }) {
  if (!gate.requires_external && gate.external_reviews.length === 0) return null;
  return (
    <div className="mt-6" data-testid="external-reviews">
      <h3 className="mb-1 font-semibold">External review</h3>
      <p className="max-w-prose text-sm">
        {!gate.requires_external
          ? "Not needed now."
          : gate.external_ok
            ? "Recorded for this version."
            : "Needed before this version can be approved. Any change to the profile makes a new version, which needs its own review."}
      </p>
      {gate.disputed_claims.length > 0 ? (
        <p className="mt-1 max-w-prose text-sm" data-testid="external-disputed">
          {gate.disputed_claims.length === 1 ? "A claim is" : `${gate.disputed_claims.length} claims are`} marked as a disputed
          allegation, so this review cannot be dropped. Ask someone who can judge the legal risk, such as a media lawyer.
        </p>
      ) : null}
      {gate.external_reviews.length > 0 ? (
        <ul className="mt-2 list-disc pl-6">
          {gate.external_reviews.map((r) => (
            <li key={r.id}>
              {r.decision === "pass" ? "Passed" : "Did not pass"}
              {r.current ? "" : " (earlier version)"}: {r.name}, {r.role}
              {r.reviewed_on ? `, ${formatLongDate(r.reviewed_on) ?? r.reviewed_on}` : ""}. Reviewed: {r.scope} Signed review: {r.document}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** The fields `checkExternalReview` reads. */
export function ExternalReviewFields() {
  return (
    <>
      <TextField id="external-name" name="name" label="Reviewer's name" hint="Only editors see it. Tell the reviewer that you record it." />
      <TextField id="external-role" name="role" label="Reviewer's role" hint="e.g. “Safeguarding adviser”." />
      <TextArea id="external-scope" name="scope" rows={2} label="What they reviewed" />
      <TextField id="external-date" name="reviewed_on" type="date" label="Date on the signed review" />
      <TextField id="external-document" name="document" label="Where the signed review is kept"
        hint="A place other editors can find it. The document itself is not uploaded here." />
      <RadioGroup id="external-decision" name="decision" legend="Result"
        options={[
          { value: "pass", label: "Passed" },
          { value: "fail", label: "Did not pass (back to draft)" },
        ]} />
      <TextArea id="external-notes" name="notes" rows={2} label="Notes" hint="Required if it did not pass. Say what must change." />
      <CheckboxField id="external-signed" name="signed" label="I have the signed review, and it is of this version" />
    </>
  );
}

export function RecordExternalReview({ entityId }: { entityId: string }) {
  return (
    <StudioForm action={recordExternalReview} submitLabel="Record external review" className="mb-4 max-w-2xl" testId="external-review-form">
      <input type="hidden" name="entityId" value={entityId} />
      <ExternalReviewFields />
    </StudioForm>
  );
}

/** Any editor can ask for one; dropping it is for a senior editor who did not write the profile. */
export function ExternalRequirement({ entityId, required }: { entityId: string; required: boolean }) {
  return (
    <details data-testid="external-requirement">
      <summary className="cursor-pointer font-medium">{required ? "Drop the external review" : "Require an external review"}</summary>
      <p className="mt-2 max-w-prose text-sm">
        {required
          ? "The profile can then be approved without one. Your reason is kept."
          : "For a profile that someone outside the team should check, such as one that touches on safeguarding or security. It cannot be approved until their signed review is recorded, and only a senior editor can drop this."}
      </p>
      <StudioForm action={requireExternalReview} submitLabel={required ? "Drop the requirement" : "Require it"}
        submitClassName={secondaryButton} className="mt-2 max-w-2xl">
        <input type="hidden" name="entityId" value={entityId} />
        <input type="hidden" name="required" value={required ? "no" : "yes"} />
        <TextArea id="external-reason" name="reason" rows={2} label={required ? "Why it is no longer needed" : "Why it needs one"} />
      </StudioForm>
    </details>
  );
}
