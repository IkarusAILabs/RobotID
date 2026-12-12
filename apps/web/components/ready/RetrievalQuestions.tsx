"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import type { RetrievalQuestion } from "../../lib/readiness/work-path";
import { primaryButton } from "../ui-classes";

/** Retrieval practice for a lesson (RDY-03). Answers stay in the browser; nothing is stored or scored. */
export function RetrievalQuestions({ questions }: { questions: readonly RetrievalQuestion[] }) {
  return (
    <div className="space-y-6">
      {questions.map((q, i) => (
        <Question key={q.id} question={q} number={i + 1} />
      ))}
    </div>
  );
}

function Question({ question: q, number }: { question: RetrievalQuestion; number: number }) {
  const [choice, setChoice] = useState<string | null>(null);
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
                  setChoice(o.id);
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
