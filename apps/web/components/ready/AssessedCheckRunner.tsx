"use client";

import Link from "next/link";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { startCheck, submitCheck } from "../../app/ready/checks/actions";
import {
  answersForCheck,
  formatWhen,
  type ScoredCheck,
  type StartCheckResult,
  type StartedCheck,
  type SubmitCheckResult,
} from "../../lib/learning/checks";
import { primaryButton } from "../ui-classes";

const START_MESSAGES: Record<Exclude<StartCheckResult["status"], "started" | "signed_out">, string> = {
  not_configured: "Checks are not available on this copy of the site.",
  unavailable: "This check is not available just now.",
  already_confirmed: "You have already confirmed this level.",
  attempt_limit: "You have no attempts left for now. Please come back later.",
  recheck_not_due: "Your re-check is not open yet. Come back on the date shown above.",
  error: "We couldn't start the check just now. Please try again.",
};

const SUBMIT_MESSAGES: Record<Exclude<SubmitCheckResult["status"], "scored" | "signed_out">, string> = {
  not_configured: "Checks are not available on this copy of the site.",
  invalid: "Those answers could not be accepted. Reload the page and start again.",
  error: "We couldn't check your answers just now. Please try again in a moment.",
};

/**
 * Runs one assessed check: start (questions drawn on the server, without answers), answer every
 * question, submit. The result says only how many were right and what happens next: the right
 * answers are never shown, because the questions are reused.
 */
export function AssessedCheckRunner({ slug, here }: { slug: string; here: string }) {
  const [attempt, setAttempt] = useState<StartedCheck | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ScoredCheck | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [pending, start] = useTransition();
  const statusRef = useRef<HTMLDivElement>(null);
  const id = useId();

  function focusStatus() {
    requestAnimationFrame(() => statusRef.current?.focus());
  }

  function begin() {
    setMessage(null);
    start(async () => {
      let r: StartCheckResult;
      try {
        r = await startCheck(slug);
      } catch {
        r = { status: "error" };
      }
      if (r.status === "started") {
        setAttempt(r.attempt);
        setChoices({});
        requestAnimationFrame(() => document.getElementById(`${id}-q0`)?.focus());
        return;
      }
      if (r.status === "signed_out") setSignedOut(true);
      else setMessage(START_MESSAGES[r.status]);
      focusStatus();
    });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!attempt) return;
    const answers = answersForCheck(attempt, choices);
    if (!answers) {
      const left = attempt.questions.filter((q) => !choices[q.question_id]).length;
      setMessage(`Answer every question first (${left} to go).`);
      focusStatus();
      return;
    }
    setMessage(null);
    start(async () => {
      let r: SubmitCheckResult;
      try {
        r = await submitCheck(attempt.attempt_id, answers);
      } catch {
        r = { status: "error" };
      }
      if (r.status === "scored") {
        setResult(r.result);
        setAttempt(null);
      } else if (r.status === "signed_out") setSignedOut(true);
      else setMessage(SUBMIT_MESSAGES[r.status]);
      focusStatus();
    });
  }

  return (
    <div data-testid="check-runner">
      <div ref={statusRef} tabIndex={-1} role="status" className="mb-4" data-testid="check-status">
        {signedOut ? (
          <p>
            <Link href={`/auth/sign-in?next=${encodeURIComponent(here)}`}>Sign in</Link> to take this check. Your result is
            private to you.
          </p>
        ) : null}
        {message ? <p className="font-semibold">{message}</p> : null}
        {result ? <ResultMessage result={result} /> : null}
      </div>

      {!attempt && !result ? (
        <button type="button" onClick={begin} disabled={pending} aria-busy={pending || undefined} className={primaryButton}>
          {pending ? "Starting…" : "Start the check"}
        </button>
      ) : null}

      {attempt ? (
        <form onSubmit={submit} noValidate className="space-y-6" data-testid="check-form">
          {attempt.is_recheck ? (
            <p className="text-ink-secondary">This is your re-check, with questions you have not seen before.</p>
          ) : null}
          {attempt.questions.map((q, i) => (
            <fieldset key={q.question_id} className="rounded-lg border border-subtle bg-surface p-5" data-testid="check-question">
              <legend id={`${id}-q${i}`} tabIndex={-1} className="mb-2 text-lg font-medium">
                {i + 1}. {q.stem}
              </legend>
              <div className="space-y-2">
                {q.options.map((o) => (
                  <label key={o.option_id} className="flex items-start gap-3">
                    <input
                      type="radio"
                      name={`${id}-${q.question_id}`}
                      value={o.option_id}
                      checked={choices[q.question_id] === o.option_id}
                      onChange={() => setChoices((prev) => ({ ...prev, [q.question_id]: o.option_id }))}
                      className="mt-1 h-5 w-5"
                    />
                    <span>{o.text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <button type="submit" disabled={pending} aria-busy={pending || undefined} className={primaryButton}>
            {pending ? "Checking…" : "Submit my answers"}
          </button>
        </form>
      ) : null}
    </div>
  );
}

function ResultMessage({ result }: { result: ScoredCheck }) {
  const score = `${result.correct} of ${result.total} right.`;
  if (!result.passed) {
    return (
      <p data-testid="check-result">
        <strong>Not passed this time.</strong> {score} Nothing is taken away: go back over the lessons and try again when you
        are ready.
      </p>
    );
  }
  if (result.confirmed) {
    return (
      <p data-testid="check-result">
        <strong>Confirmed.</strong> {score} This level is now part of your record. <Link href="/journey">See My Journey</Link>
        <AwardedBadges badges={result.newly_awarded_badges} />
      </p>
    );
  }
  if (result.is_recheck) {
    return (
      <p data-testid="check-result">
        <strong>Passed.</strong> {score} <Link href="/journey">See My Journey</Link>
        <AwardedBadges badges={result.newly_awarded_badges} />
      </p>
    );
  }
  return (
    <p data-testid="check-result">
      <strong>Passed.</strong> {score} To confirm the level, take the re-check from {formatWhen(result.recheck_due_at)}: it
      shows the learning has lasted. <Link href="/journey">See My Journey</Link>
      <AwardedBadges badges={result.newly_awarded_badges} />
    </p>
  );
}

/** A quiet inline award note: no modal, no confetti (design_system.md §5.22). */
function AwardedBadges({ badges }: { badges?: ScoredCheck["newly_awarded_badges"] }) {
  if (!badges || badges.length === 0) return null;
  const names = badges.map((b) => b.name).join(", ");
  return (
    <span className="mt-2 block rounded-lg border border-subtle bg-sunken p-3" data-testid="check-badges">
      <strong>{badges.length === 1 ? "New badge: " : "New badges: "}</strong>
      {names}. <Link href="/academy">See it in the Academy</Link>.
    </span>
  );
}
