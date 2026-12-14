"use client";

import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import { dangerButton, primaryButton, secondaryButton, textInput } from "../../components/ui-classes";
import type { DeleteResult, ExportResult } from "../../lib/privacy/rights";
import { deleteMyAccount, exportMyData, requestErasure } from "./actions";

const EXPORT_MESSAGES: Record<Exclude<ExportResult["status"], "ok">, string> = {
  signed_out: "Your session has ended. Sign in again, then download your data.",
  not_configured: "Downloads are not available on this copy of the site.",
  rate_limited: "You downloaded your data less than an hour ago. Please try again later.",
  error: "We couldn't prepare your data just now. Please try again later.",
};

/** PRF-04: builds the file on the server and saves it in the browser. */
export function ExportMyData() {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");

  function download() {
    setMessage("");
    start(async () => {
      let result: ExportResult;
      try {
        result = await exportMyData();
      } catch {
        result = { status: "error" };
      }
      if (result.status !== "ok") {
        setMessage(EXPORT_MESSAGES[result.status]);
        return;
      }
      const url = URL.createObjectURL(new Blob([result.json], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = result.filename;
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMessage(`Downloaded ${result.filename}.`);
    });
  }

  return (
    <div>
      <button type="button" onClick={download} disabled={pending} aria-busy={pending || undefined} className={primaryButton}>
        {pending ? "Preparing…" : "Download my data"}
      </button>
      <p role="status" className="mt-3" data-testid="export-status">
        {message}
      </p>
    </div>
  );
}

/** PRF-05 (#DL165): an explicit erasure request; signing in does not cancel it. */
export function RequestErasure() {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");

  function ask() {
    start(async () => {
      let r: Awaited<ReturnType<typeof requestErasure>>;
      try {
        r = await requestErasure();
      } catch {
        r = { status: "error" };
      }
      setMessage(
        r.status === "ok"
          ? `Your request is recorded. Your reference is ${r.reference}. We will erase your data within one month and tell you when it is done.`
          : "We couldn't record your request just now. Please try again later.",
      );
    });
  }

  return (
    <div>
      <button type="button" onClick={ask} disabled={pending} aria-busy={pending || undefined} className={secondaryButton}>
        {pending ? "Sending…" : "Ask us to erase my data"}
      </button>
      <p role="status" className="mt-3" data-testid="erasure-status">
        {message}
      </p>
    </div>
  );
}

const initialDelete: DeleteResult = { status: "idle" };

/** PRF-05: typed confirmation, then the 14-day grace window. */
export function DeleteMyAccount() {
  const [state, formAction, isPending] = useActionState(deleteMyAccount, initialDelete);
  const summaryRef = useRef<HTMLDivElement>(null);
  const fieldError = state.fieldErrors?.["delete-confirm"];

  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      noValidate
      data-testid="delete-account"
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary
          ref={summaryRef}
          title="Account not deleted"
          message={state.message}
          errors={fieldError ? [{ href: "#delete-confirm", message: fieldError }] : []}
        />
      ) : null}
      <label htmlFor="delete-confirm" className="mb-1 block font-medium">
        Type DELETE to confirm
      </label>
      <input
        id="delete-confirm"
        name="confirm"
        type="text"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={fieldError ? true : undefined}
        aria-describedby={fieldError ? "delete-confirm-error" : undefined}
        className={textInput}
      />
      {fieldError ? (
        <p id="delete-confirm-error" className="mt-1 font-semibold text-error">
          {fieldError}
        </p>
      ) : null}
      <div className="mt-4">
        <button type="submit" disabled={isPending} className={dangerButton}>
          {isPending ? "Please wait…" : "Delete my account"}
        </button>
      </div>
    </form>
  );
}
