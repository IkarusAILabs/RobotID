"use client";

import Link from "next/link";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { savePracticeAnswers } from "../../app/ready/work/path/actions";
import type { SavePracticeResult } from "../../lib/learning/practice";
import type { RetrievalQuestion } from "../../lib/readiness/work-path";
import { primaryButton, secondaryButton } from "../ui-classes";

/**
 * Retrieval practice for a lesson (RDY-03). Feedback is immediate and stays in the browser.
 * With `lessonSlug`, a signed-in reader may also choose to save their answers privately to
 * My Journey; the server scores them (ADR-010), and nothing is saved unless they ask.
 */
export function RetrievalQuestions({
  questions,
  lessonSlug,
}: {
  questions: readonly RetrievalQuestion[];
  lessonSlug?: string;
}) {
  const [choices, setChoices] = useState<Record<string, string>>({});
  return (
    <div className="space-y-6">
      {questions.map((q, i) => (
        <Question
          key={q.id}
          question={q}
          number={i + 1}
          choice={choices[q.id] ?? null}
          onChoose={(optionId) => setChoices((prev) => ({ ...prev, [q.id]: optionId }))}
        />
      ))}
      {lessonSlug ? <SavePractice lessonSlug={lessonSlug} questions={questions} choices={choices} /> : null}
    </div>
  );
}

function Question({
  question: q,
  number,
  choice,
  onChoose,
}: {
  question: RetrievalQuestion;
  number: number;
  choice: string | null;
  onChoose: (optionId: string) => void;
}) {
  const [checked, setChecked] = useState(false);
  const [missing, setMissing] = useState(false);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const id = useId();

  function check(e: FormEvent) {
    e.preventDefault();
    if (!choice) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setChecked(true);
    requestAnimationFrame(() => feedbackRef.current?.focus());
  }

  const right = checked && choice === q.answer;
  const errorId = `${id}-error`;
  return (
    <form onSubmit={check} noValidate className="rounded-lg border border-subtle bg-surface p-5" data-testid="retrieval-question">
      <fieldset aria-describedby={missing ? errorId : undefined}>
        <legend className="mb-2 text-lg font-medium">
          {number}. {q.prompt}
        </legend>
        {missing ? (
          <p id={errorId} className="mb-2 font-semibold text-error" role="alert">
            Choose an answer first.
          </p>
        ) : null}
        <div className="space-y-2">
          {q.options.map((o) => (
            <label key={o.id} className="flex items-start gap-3">
              <input
                type="radio"
                name={`${id}-answer`}
                value={o.id}
                checked={choice === o.id}
                onChange={() => {
                  onChoose(o.id);
                  setChecked(false);
                  setMissing(false);
                }}
                className="mt-1 h-5 w-5"
              />
              <span>{o.text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className={`${primaryButton} mt-4`}>
        Check my answer
      </button>
      {checked ? (
        <p ref={feedbackRef} tabIndex={-1} className="mt-4" data-testid="retrieval-feedback">
          <strong>{right ? "Right." : "Not quite."}</strong> {q.explanation}
        </p>
      ) : null}
    </form>
  );
}

function SavePractice({
  lessonSlug,
  questions,
  choices,
}: {
  lessonSlug: string;
  questions: readonly RetrievalQuestion[];
  choices: Record<string, string>;
}) {
  const [result, setResult] = useState<SavePracticeResult | null>(null);
  const [pending, startTransition] = useTransition();
  const answered = questions.filter((q) => choices[q.id] !== undefined).length;
  const complete = answered === questions.length;
  const statusRef = useRef<HTMLParagraphElement>(null);
  const here = `/ready/work/path/${lessonSlug}`;

  function save() {
    if (!complete) {
      setResult({ status: "invalid" });
      requestAnimationFrame(() => statusRef.current?.focus());
      return;
    }
    startTransition(async () => {
      let outcome: SavePracticeResult;
      try {
        outcome = await savePracticeAnswers(lessonSlug, choices);
      } catch {
        outcome = { status: "error" };
      }
      setResult(outcome);
      requestAnimationFrame(() => statusRef.current?.focus());
    });
  }

  return (
    <section aria-labelledby={`save-${lessonSlug}`} className="rounded-lg border border-subtle p-5" data-testid="practice-save">
      <h3 id={`save-${lessonSlug}`} className="mb-1 text-lg font-semibold">
        Keep a private record
      </h3>
      <p className="mb-3 text-ink-secondary">
        Signed in? Save your answers to My Journey. Only you can see them, they are checked on our server, and practice
        never counts towards milestones.
      </p>
      <button type="button" onClick={save} disabled={pending} aria-busy={pending || undefined} className={secondaryButton}>
        {pending ? "Saving…" : "Save my answers to My Journey"}
      </button>
      {result ? (
        <p ref={statusRef} tabIndex={-1} role="status" className="mt-3" data-testid="practice-save-status">
          <SaveMessage result={result} here={here} remaining={questions.length - answered} />
        </p>
      ) : null}
    </section>
  );
}

function SaveMessage({ result, here, remaining }: { result: SavePracticeResult; here: string; remaining: number }) {
  switch (result.status) {
    case "saved":
      return (
        <>
          <strong>Saved.</strong> {result.correct} of {result.total} right this time.{" "}
          <Link href="/journey">See My Journey</Link>
        </>
      );
    case "signed_out":
      return (
        <>
          <Link href={`/auth/sign-in?next=${encodeURIComponent(here)}`}>Sign in</Link> to save your answers. Your
          answers here still work without an account.
        </>
      );
    case "invalid":
      return remaining > 0 ? (
        <>Answer every question first ({remaining} to go).</>
      ) : (
        <>Those answers could not be saved. Reload the page and try again.</>
      );
    case "unavailable":
      return <>Saving is not available for this lesson yet. The questions still work here.</>;
    case "rate_limited":
      return <>You have saved a lot of answers in the last hour. Please try again later.</>;
    case "not_configured":
      return <>Saving is not available on this copy of the site.</>;
    default:
      return <>We couldn&apos;t save your answers just now. Please try again.</>;
  }
}
