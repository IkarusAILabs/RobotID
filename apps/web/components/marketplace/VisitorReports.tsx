"use client";

import Link from "next/link";
import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { readVisitorAnswer, sendVisitorReport } from "../../app/solutions/actions";
import type { FieldErrors } from "../../lib/auth/form-state";
import type { VisitorAnswerState, VisitorReportState } from "../../lib/marketplace/reports";
import { TextField } from "../studio/fields";
import { card, notice, primaryButton } from "../ui-classes";
import { ReportFields, ReportState } from "./ReportFields";

/** Where the answer is read. */
const ANSWERS = "/solutions/reports";

/** Reports a listing without an account (ADR-030). The number is shown here once: we do not keep it. */
export function VisitorReportForm({ slug }: { slug: string }) {
  const [state, send, pending] = useActionState<VisitorReportState, FormData>(sendVisitorReport, { status: "idle" });
  const sent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "sent") sent.current?.focus();
  }, [state]);

  if (state.status === "sent") {
    return (
      <div ref={sent} tabIndex={-1} role="status" className={notice} data-testid="visitor-report-sent">
        <p className="mb-2">Thank you. We have your report. Its number is</p>
        <p className="mb-2 break-words text-xl font-semibold" data-testid="visitor-report-number">
          {state.number}
        </p>
        <p>
          Write it down now. You need it to <Link href={ANSWERS}>read our answer</Link>, and we cannot show it to you again. Whoever has
          the number can read the answer.
        </p>
      </div>
    );
  }
  return (
    <VisitorForm state={state} send={send} pending={pending} submitLabel="Send the report" testId="visitor-report-form">
      <input type="hidden" name="slug" value={slug} />
      <ReportFields />
      <div className="hidden" aria-hidden="true">
        <label htmlFor="visitor-report-website">Leave this empty</label>
        <input id="visitor-report-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
    </VisitorForm>
  );
}

/** Reads the answer to a report with its number. */
export function VisitorAnswerForm() {
  const [state, send, pending] = useActionState<VisitorAnswerState, FormData>(readVisitorAnswer, { status: "idle" });
  const found = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "found") found.current?.focus();
  }, [state]);
  return (
    <>
      <VisitorForm state={state} send={send} pending={pending} submitLabel="Read the answer" testId="visitor-answer-form">
        <TextField
          id="number"
          name="number"
          label="Number of your report"
          hint="You got it when you sent the report. It looks like 1A2B3-C4D5E-6F708-19A2B."
          autoComplete="off"
        />
      </VisitorForm>
      {state.status === "found" ? (
        <div ref={found} tabIndex={-1} role="status" className={`${card} mt-6`} data-testid="visitor-answer">
          <ReportState report={state.report} sent={state.sent} />
        </div>
      ) : null}
    </>
  );
}

function VisitorForm({
  state,
  send,
  pending,
  submitLabel,
  testId,
  children,
}: {
  state: { status: string; message?: string; fieldErrors?: FieldErrors };
  send: (formData: FormData) => void;
  pending: boolean;
  submitLabel: string;
  testId: string;
  children: ReactNode;
}) {
  const summary = useRef<HTMLDivElement>(null);
  const wrong = state.status === "invalid" || state.status === "error";
  useEffect(() => {
    if (wrong) summary.current?.focus();
  }, [state, wrong]);
  return (
    <form
      action={send}
      onSubmit={(event) => {
        // So that what was typed stays when something is wrong with it.
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => send(formData));
      }}
      noValidate
      data-testid={testId}
      aria-busy={pending || undefined}
    >
      {wrong ? (
        <ErrorSummary
          ref={summary}
          message={state.message}
          errors={Object.entries(state.fieldErrors ?? {})
            .filter((e): e is [string, string] => typeof e[1] === "string")
            .map(([field, message]) => ({ href: `#${field}`, message }))}
        />
      ) : null}
      {children}
      <button type="submit" disabled={pending} className={`${primaryButton} mt-4`}>
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
