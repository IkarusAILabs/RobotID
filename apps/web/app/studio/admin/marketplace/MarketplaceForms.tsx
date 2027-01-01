"use client";

import { ErrorSummary } from "@platform/ui";
import { useActionState, useEffect, useRef, useState } from "react";
import { FieldError, summaryItems } from "../../../../components/auth/FieldError";
import { ConfirmAction } from "../../../../components/marketplace/ConfirmAction";
import { ConfirmForm } from "../../../../components/studio/ConfirmForm";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { CheckboxField, TextArea, TextField } from "../../../../components/studio/fields";
import { dangerButton, secondaryButton, textInput } from "../../../../components/ui-classes";
import { initialActionResult } from "../../../../lib/auth/form-state";
import {
  ASSESSMENTS,
  CHOOSABLE_MODES,
  MODE_LABELS,
  PREVIEW_SCOPES,
  REASON_MAX,
  REFERENCE_MAX,
  SCOPE_LABELS,
  type MarketplaceMode,
  type PreviewScope,
} from "../../../../lib/marketplace/mode";
import { deleteUnusedMedia, inviteCompany, setCompanySuspended, setMarketplaceMode, withdrawCompanyInvite } from "./actions";

const radio = "h-6 w-6 shrink-0 accent-accent";

function effect(mode: FormDataEntryValue | null, scope: FormDataEntryValue | null): string {
  if (mode === "off") return "The marketplace closes for everyone at once, staff included. Nothing is deleted.";
  if (mode === "preview")
    return scope === "pilot"
      ? "People outside the team can be invited, set up a company and enter details about it. Your name is recorded with what you confirmed."
      : "People with a staff role can be invited, set up a company and enter details about it. Nobody else can.";
  return "No option is chosen.";
}

/** Switches the marketplace between off and preview. Confirmed in a dialog that says what will happen. */
export function MarketplaceModeForm({ current }: { current: MarketplaceMode }) {
  const [state, formAction, isPending] = useActionState(setMarketplaceMode, initialActionResult);
  const [mode, setMode] = useState<MarketplaceMode>(current);
  const [scope, setScope] = useState<PreviewScope | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);
  const errors = state.fieldErrors;
  return (
    <ConfirmForm
      action={formAction}
      confirmTitle="Confirm who can use the marketplace"
      confirmBody={(fd) => <p>{effect(fd.get("mode"), fd.get("scope"))} The change and your reason are logged.</p>}
      confirmLabel="Yes, change it"
      submitLabel={isPending ? "Saving…" : "Change the setting"}
      submitDisabled={isPending}
      testId="marketplace-mode-form"
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary
          ref={summaryRef}
          message={state.message}
          errors={summaryItems(errors, ["mode", "scope", "confirmed", "reference", "reason"], "marketplace-")}
        />
      ) : null}
      <fieldset id="marketplace-mode" tabIndex={-1} className="m-0 mb-4 border-0 p-0">
        <legend className="mb-2 font-medium">Who can use the marketplace</legend>
        {errors?.mode ? <FieldError id="marketplace-mode-error" message={errors.mode} /> : null}
        <div className="space-y-2">
          {CHOOSABLE_MODES.map((m) => (
            <div key={m} className="flex items-center gap-3">
              <input
                id={`marketplace-mode-${m}`}
                type="radio"
                name="mode"
                value={m}
                checked={m === mode}
                onChange={() => setMode(m)}
                className={radio}
              />
              <label htmlFor={`marketplace-mode-${m}`}>{MODE_LABELS[m]}</label>
            </div>
          ))}
        </div>
      </fieldset>
      {mode === "preview" ? (
        <fieldset id="marketplace-scope" tabIndex={-1} className="m-0 mb-4 border-0 p-0">
          <legend className="mb-2 font-medium">Who the preview is for</legend>
          {errors?.scope ? <FieldError id="marketplace-scope-error" message={errors.scope} /> : null}
          <div className="space-y-2">
            {PREVIEW_SCOPES.map((s) => (
              <div key={s} className="flex items-center gap-3">
                <input
                  id={`marketplace-scope-${s}`}
                  type="radio"
                  name="scope"
                  value={s}
                  checked={s === scope}
                  onChange={() => setScope(s)}
                  className={radio}
                />
                <label htmlFor={`marketplace-scope-${s}`}>{SCOPE_LABELS[s]}</label>
              </div>
            ))}
          </div>
        </fieldset>
      ) : null}
      {mode === "preview" && scope === "pilot" ? (
        <>
          <fieldset id="marketplace-confirmed" tabIndex={-1} className="m-0 mb-4 border-0 p-0" data-testid="assessments">
            <legend className="mb-2 font-medium">What has been done</legend>
            <p className="mb-2 text-sm text-ink-secondary">
              Tick only what is finished and approved by whoever has to approve it. The site records your answer and cannot check it.
            </p>
            {errors?.confirmed ? <FieldError id="marketplace-confirmed-error" message={errors.confirmed} /> : null}
            {Object.entries(ASSESSMENTS).map(([code, label]) => (
              <CheckboxField key={code} id={`confirmed-${code}`} name="confirmed" value={code} label={label} />
            ))}
          </fieldset>
          <div className="mb-4 flex flex-col">
            <label htmlFor="marketplace-reference" className="mb-1 font-medium">
              Who decided, when, and where the documents are
            </label>
            {errors?.reference ? <FieldError id="marketplace-reference-error" message={errors.reference} /> : null}
            <input
              id="marketplace-reference"
              name="reference"
              type="text"
              maxLength={REFERENCE_MAX}
              autoComplete="off"
              aria-invalid={errors?.reference ? true : undefined}
              aria-describedby={errors?.reference ? "marketplace-reference-error" : undefined}
              className={textInput}
            />
          </div>
        </>
      ) : null}
      <div className="mb-4 flex flex-col">
        <label htmlFor="marketplace-reason" className="mb-1 font-medium">
          Reason for the change
        </label>
        {errors?.reason ? <FieldError id="marketplace-reason-error" message={errors.reason} /> : null}
        <input
          id="marketplace-reason"
          name="reason"
          type="text"
          maxLength={REASON_MAX}
          autoComplete="off"
          aria-invalid={errors?.reason ? true : undefined}
          aria-describedby={errors?.reason ? "marketplace-reason-error" : undefined}
          className={textInput}
        />
      </div>
    </ConfirmForm>
  );
}

export function InviteCompanyForm() {
  return (
    <StudioForm action={inviteCompany} submitLabel="Invite this address" testId="invite-company-form">
      <TextField id="email" name="email" type="email" label="Email address" />
    </StudioForm>
  );
}

export function WithdrawCompanyInvite({ id, email }: { id: string; email: string }) {
  return (
    <StudioForm
      action={withdrawCompanyInvite}
      submitLabel={`Withdraw the invitation for ${email}`}
      submitClassName={secondaryButton}
    >
      <input type="hidden" name="id" value={id} />
    </StudioForm>
  );
}

export function SuspendCompany({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmAction
      action={setCompanySuspended}
      title={`Suspend ${name}?`}
      body="Its members can no longer open it, and its listings and images disappear, at once. Nothing is deleted. Its members read your message."
      confirmLabel="Yes, suspend it"
      submitLabel={`Suspend ${name}`}
      submitClassName={dangerButton}
      fields={[`note-${id}`]}
    >
      <input type="hidden" name="company" value={id} />
      <input type="hidden" name="suspend" value="yes" />
      <TextArea
        id={`note-${id}`}
        name="note"
        label={`Message to ${name}`}
        hint="Say why, and what they can do about it. Do not say who reported something. 10 to 1,000 characters."
        rows={3}
      />
    </ConfirmAction>
  );
}

export function RestoreCompany({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmAction
      action={setCompanySuspended}
      title={`Restore ${name}?`}
      body="Its members can open it again, and listings that were published are published again."
      confirmLabel="Yes, restore it"
      submitLabel={`Restore ${name}`}
    >
      <input type="hidden" name="company" value={id} />
      <input type="hidden" name="suspend" value="no" />
    </ConfirmAction>
  );
}

export function DeleteUnusedMedia() {
  return (
    <ConfirmAction
      action={deleteUnusedMedia}
      title="Delete these files?"
      body="Images and documents that nothing uses are deleted from the store. This cannot be undone."
      confirmLabel="Yes, delete them"
      submitLabel="Delete the unused files"
      submitClassName={dangerButton}
      testId="delete-unused-media"
    />
  );
}
