"use client";

import { ErrorSummary } from "@platform/ui";
import { useActionState, useEffect, useRef } from "react";
import { FieldError, summaryItems } from "../../../../components/auth/FieldError";
import { ConfirmForm } from "../../../../components/studio/ConfirmForm";
import { dangerButton, textInput } from "../../../../components/ui-classes";
import { initialActionResult } from "../../../../lib/auth/form-state";
import {
  CAPABILITY_LABELS,
  ROLE_LABELS,
  STAFF_CAPABILITIES,
  STAFF_ROLES,
  isStaffRole,
} from "../../../../lib/auth/staff";
import { grantRole, revokeRole } from "./actions";

function roleLabel(value: FormDataEntryValue | null): string {
  return isStaffRole(value) ? ROLE_LABELS[value] : "no role chosen";
}

/** Grant or change a staff role (AUTH-04). Confirmed in a dialog before it is sent. */
export function GrantRoleForm() {
  const [state, formAction, isPending] = useActionState(grantRole, initialActionResult);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);

  const fieldErrors = state.fieldErrors;
  return (
    <ConfirmForm
      action={formAction}
      confirmTitle="Confirm role change"
      confirmBody={(fd) => (
        <p>
          Give <strong>{String(fd.get("email") ?? "").trim() || "(no email entered)"}</strong> the role{" "}
          <strong>{roleLabel(fd.get("role"))}</strong>? Any role they hold now is replaced. The change is
          logged.
        </p>
      )}
      confirmLabel="Yes, change role"
      submitLabel={isPending ? "Saving…" : "Grant role"}
      submitDisabled={isPending}
      testId="grant-role-form"
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary
          ref={summaryRef}
          message={state.message}
          errors={summaryItems(fieldErrors, ["email", "role"], "grant-")}
        />
      ) : null}
      <div className="flex flex-col mb-4">
        <label htmlFor="grant-email" className="font-medium mb-1">
          Email address of an existing account
        </label>
        {fieldErrors?.email ? <FieldError id="grant-email-error" message={fieldErrors.email} /> : null}
        <input
          id="grant-email"
          name="email"
          type="email"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={fieldErrors?.email ? true : undefined}
          aria-describedby={fieldErrors?.email ? "grant-email-error" : undefined}
          className={textInput}
        />
      </div>
      <div className="flex flex-col mb-4">
        <label htmlFor="grant-role" className="font-medium mb-1">
          Role
        </label>
        {fieldErrors?.role ? <FieldError id="grant-role-error" message={fieldErrors.role} /> : null}
        <select
          id="grant-role"
          name="role"
          defaultValue=""
          aria-invalid={fieldErrors?.role ? true : undefined}
          aria-describedby={fieldErrors?.role ? "grant-role-error" : undefined}
          className="h-11 w-full max-w-md rounded border-2 border-control bg-surface px-2 text-ink"
        >
          <option value="" disabled>
            Choose a role
          </option>
          {STAFF_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
      <fieldset className="border-0 p-0 m-0 mb-6">
        <legend className="font-medium mb-2">Capabilities (optional)</legend>
        <div className="space-y-2">
          {STAFF_CAPABILITIES.map((c) => (
            <div key={c} className="flex items-center gap-3">
              <input id={`cap-${c}`} type="checkbox" name="capabilities" value={c} className="h-6 w-6 accent-accent" />
              <label htmlFor={`cap-${c}`}>{CAPABILITY_LABELS[c]}</label>
            </div>
          ))}
        </div>
      </fieldset>
    </ConfirmForm>
  );
}

/** Revoke one person's role. Confirmed in a dialog; the database refuses self-revoke and the last admin. */
export function RevokeRoleButton({ userId, email, role }: { userId: string; email: string; role: string }) {
  const [state, formAction, isPending] = useActionState(revokeRole, initialActionResult);
  return (
    <div>
      <ConfirmForm
        action={formAction}
        confirmTitle="Revoke staff role"
        confirmBody={() => (
          <p>
            Revoke the {role} role from <strong>{email}</strong>? They lose Studio access straight
            away. The change is logged.
          </p>
        )}
        confirmLabel="Yes, revoke"
        submitLabel={isPending ? "Revoking…" : "Revoke"}
        submitClassName={dangerButton}
        submitDisabled={isPending}
      >
        <input type="hidden" name="userId" value={userId} />
      </ConfirmForm>
      {state.status === "error" ? (
        <p role="alert" className="mt-1 text-sm text-error">
          <span aria-hidden="true">✕ </span>
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
