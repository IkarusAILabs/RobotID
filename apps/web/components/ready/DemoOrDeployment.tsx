"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { EvidenceClassChip, formatLongDate } from "@platform/ui";
import { propertyLabel } from "../../lib/profile/properties";
import { BAND_TEXT, BANDS, type DeploymentBand, type ExerciseItem } from "../../lib/readiness/bands";
import { primaryButton } from "../ui-classes";

/**
 * RDY-04 "Demo or deployment?" (CSC-02 brought forward, #DL174). One robot at a time: the
 * reader chooses a band, then sees the reviewed evidence. Nothing is stored or scored.
 */
export function DemoOrDeployment({ items }: { items: readonly ExerciseItem[] }) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<DeploymentBand | null>(null);
  const [checked, setChecked] = useState(false);
  const [missing, setMissing] = useState(false);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const id = useId();

  useEffect(() => {
    if (checked) resultRef.current?.focus();
  }, [checked]);

  useEffect(() => {
    if (moved.current) questionRef.current?.focus();
  }, [index]);

  const item = items[index];
  if (!item) return null;

  function check(e: FormEvent) {
    e.preventDefault();
    if (!choice) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setChecked(true);
  }

  function next() {
    moved.current = true;
    setChoice(null);
    setChecked(false);
    setMissing(false);
    setIndex((i) => (i + 1) % items.length);
  }

  const evidencedLong = item.evidencedOn ? formatLongDate(item.evidencedOn) : null;
  const errorId = `${id}-error`;
  const isLast = index === items.length - 1;

  return (
    <section aria-labelledby={`${id}-q`} className="max-w-prose rounded-lg border border-subtle bg-surface p-5" data-testid="dod-item">
      <p className="mb-1 text-sm text-ink-secondary">
        Robot {index + 1} of {items.length}
      </p>
      <h2 id={`${id}-q`} ref={questionRef} tabIndex={-1} className="mb-1 text-2xl font-semibold">
        {item.name}
      </h2>
      {item.modelLine ? <p className="mb-3 text-ink-secondary">{item.modelLine}</p> : null}

      <form onSubmit={check} noValidate>
        <fieldset aria-describedby={missing ? errorId : undefined}>
          <legend className="mb-2 text-lg font-medium">
            How far has {item.name} got: deployed, piloted, or only demonstrated?
          </legend>
          {missing ? (
            <p id={errorId} className="mb-2 font-semibold text-error" role="alert">
              Choose an answer first.
            </p>
          ) : null}
          <div className="space-y-2">
            {BANDS.map((band) => (
              <label key={band} className="flex items-start gap-3">
                <input
                  type="radio"
                  name="band"
                  value={band}
                  checked={choice === band}
                  disabled={checked}
                  onChange={() => setChoice(band)}
                  className="mt-1 h-5 w-5"
                />
                <span>{BAND_TEXT[band].choice}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {!checked ? (
          <button type="submit" className={`mt-4 ${primaryButton}`}>
            Check my answer
          </button>
        ) : null}
      </form>

      {checked && choice ? (
        <div className="mt-6 border-t border-subtle pt-5" data-testid="dod-result">
          <h3 ref={resultRef} tabIndex={-1} className="mb-2 text-xl font-semibold">
            The evidence says: {BAND_TEXT[item.band].name}
          </h3>
          <p className="mb-2">
            {choice === item.band
              ? "Your answer matches the evidence."
              : `You said ${BAND_TEXT[choice].name.toLowerCase()}. ${BAND_TEXT[item.band].meaning}`}
          </p>
          {item.statusName ? (
            <p className="mb-3">
              Deployment status: <strong>{item.statusName}</strong>
              {evidencedLong ? ` (evidenced ${evidencedLong})` : ""}
            </p>
          ) : null}

          {item.evidence.length > 0 ? (
            <ul className="mb-4 space-y-3" aria-label={`Evidence about how ${item.name} is used`}>
              {item.evidence.map((e) => (
                <li key={e.id} className="rounded border border-subtle p-3">
                  <p className="font-semibold">
                    {propertyLabel(e.property)}: {e.value}
                  </p>
                  <p className="my-1 text-sm">
                    <EvidenceClassChip evidenceClass={e.evidenceClass} showName />
                  </p>
                  {e.quote ? (
                    <blockquote className="border-l-4 border-subtle pl-3 text-ink-secondary">“{e.quote}”</blockquote>
                  ) : null}
                  {e.sourceTitle || e.sourcePublisher ? (
                    <p className="mt-1 text-sm">
                      Source:{" "}
                      {e.sourceUrl ? (
                        <a href={e.sourceUrl} rel="noopener noreferrer">
                          {e.sourceTitle ?? e.sourcePublisher}
                        </a>
                      ) : (
                        (e.sourceTitle ?? e.sourcePublisher)
                      )}
                      {e.sourceTitle && e.sourcePublisher ? `, ${e.sourcePublisher}` : ""}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-ink-secondary">No claim about how it is used has been published yet.</p>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={next} className={primaryButton}>
              {isLast ? "Start again" : "Next robot"}
            </button>
            <Link href={`/universe/${item.slug}`}>Read the full profile of {item.name}</Link>
          </div>
        </div>
      ) : null}
    </section>
  );
}
