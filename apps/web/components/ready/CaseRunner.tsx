"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { QUALITY_TEXT, type ReadinessCase } from "../../lib/readiness/cases";
import { primaryButton, secondaryButton } from "../ui-classes";

/**
 * RDY-07 case player: one decision at a time, rubric feedback after each, then a debrief.
 * Choices stay in this page; nothing is stored or scored.
 */
export function CaseRunner({ readinessCase: c }: { readinessCase: ReadinessCase }) {
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [missing, setMissing] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const feedbackRef = useRef<HTMLHeadingElement>(null);
  const stepRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const id = useId();

  useEffect(() => {
    if (answered) feedbackRef.current?.focus();
  }, [answered]);

  useEffect(() => {
    if (moved.current) stepRef.current?.focus();
  }, [step]);

  const done = step >= c.steps.length;
  const current = c.steps[step];

  function decide(e: FormEvent) {
    e.preventDefault();
    if (!choice) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setAnswered(true);
    setHistory((h) => [...h.slice(0, step), choice]);
  }

  function next() {
    moved.current = true;
    setChoice(null);
    setAnswered(false);
    setStep((s) => s + 1);
  }

  function restart() {
    moved.current = true;
    setChoice(null);
    setAnswered(false);
    setHistory([]);
    setStep(0);
  }

  if (done || !current) {
    return (
      <section aria-labelledby={`${id}-debrief`} className="rounded-lg border border-subtle bg-surface p-5" data-testid="case-debrief">
        <h2 id={`${id}-debrief`} ref={stepRef} tabIndex={-1} className="mb-3 text-2xl font-semibold">
          Debrief
        </h2>
        <h3 className="mb-2 text-lg font-semibold">Your choices</h3>
        <ol className="mb-4 list-decimal space-y-2 pl-6">
          {c.steps.map((s, i) => {
            const picked = s.options.find((o) => o.id === history[i]);
            return (
              <li key={s.id}>
                {s.question} <em>{picked?.text ?? "No choice"}</em>
                {picked ? <strong> ({QUALITY_TEXT[picked.quality]})</strong> : null}
              </li>
            );
          })}
        </ol>
        <h3 className="mb-2 text-lg font-semibold">What to take away</h3>
        <ul className="mb-4 list-disc space-y-1 pl-6">
          {c.debrief.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
        <h3 className="mb-2 text-lg font-semibold">Go further</h3>
        <ul className="mb-4 list-disc space-y-1 pl-6">
          {c.links.map((l) => (
            <li key={l.href}>
              <Link href={l.href}>{l.label}</Link>
            </li>
          ))}
        </ul>
        <button type="button" className={secondaryButton} onClick={restart}>
          Try the case again
        </button>
      </section>
    );
  }

  const picked = current.options.find((o) => o.id === choice);
  const errorId = `${id}-error`;
  return (
    <section aria-labelledby={`${id}-step`} className="rounded-lg border border-subtle bg-surface p-5" data-testid="case-step">
      <p className="mb-1 text-sm text-ink-secondary">
        Decision {step + 1} of {c.steps.length}
      </p>
      <h2 id={`${id}-step`} ref={stepRef} tabIndex={-1} className="mb-3 text-2xl font-semibold">
        {current.question}
      </h2>
      <div className="mb-4 space-y-2">
        {current.situation.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <form onSubmit={decide} noValidate>
        <fieldset aria-describedby={missing ? errorId : undefined} disabled={answered}>
          <legend className="mb-2 font-medium">Choose what you would do</legend>
          {missing ? (
            <p id={errorId} className="mb-2 font-semibold text-error" role="alert">
              Choose an option first.
            </p>
          ) : null}
          <div className="space-y-2">
            {current.options.map((o) => (
              <label key={o.id} className="flex items-start gap-3">
                <input
                  type="radio"
                  name={`${id}-${current.id}`}
                  value={o.id}
                  checked={choice === o.id}
                  onChange={() => {
                    setChoice(o.id);
                    setMissing(false);
                  }}
                  className="mt-1 h-5 w-5"
                />
                <span>{o.text}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {!answered ? (
          <button type="submit" className={`${primaryButton} mt-4`}>
            Decide
          </button>
        ) : null}
      </form>
      {answered && picked ? (
        <div className="mt-4 border-l-4 border-subtle pl-3" data-testid="case-feedback">
          <h3 ref={feedbackRef} tabIndex={-1} className="mb-1 text-lg font-semibold">
            {QUALITY_TEXT[picked.quality]}
          </h3>
          <p className="mb-3">{picked.feedback}</p>
          <button type="button" className={primaryButton} onClick={next}>
            {step + 1 < c.steps.length ? "Next decision" : "See the debrief"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
