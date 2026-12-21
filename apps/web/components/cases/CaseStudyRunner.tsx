"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import { scoreCaseStudy } from "../../app/case-studies/actions";
import type { CaseChoice, CaseStudy, CriterionFeedback, ScoreCaseResult } from "../../lib/cases/studies";
import { primaryButton, secondaryButton } from "../ui-classes";

const MESSAGES: Record<Exclude<ScoreCaseResult["status"], "scored" | "signed_out">, string> = {
  not_configured: "Scoring is not available on this copy of the site.",
  unavailable: "This case is no longer published, so it cannot be scored.",
  changed: "This case was updated after you opened it. Reload the page to work through the new version.",
  attempt_limit: "You have had ten cases scored in the last 24 hours. Please come back tomorrow.",
  invalid: "Those choices could not be accepted. Reload the page and start again.",
  error: "We couldn't score your reasons just now. Please try again in a moment.",
};

type Stage = CaseStudy["definition"]["stages"][number];

/**
 * CSE-01, CSE-05 case player: one decision at a time, its consequence, then a debrief. The path is
 * decided by the case definition alone. Choices stay here until the reader asks for a score; the
 * server then replays the path, so nothing this component says is trusted.
 */
export function CaseStudyRunner({ study, signedIn, here }: { study: CaseStudy; signedIn: boolean; here: string }) {
  const { definition } = study;
  const [stageId, setStageId] = useState<string | null>(definition.startStageId);
  const [log, setLog] = useState<CaseChoice[]>([]);
  const [optionId, setOptionId] = useState<string | null>(null);
  const [itemIds, setItemIds] = useState<string[]>([]);
  const [decided, setDecided] = useState(false);
  const [missing, setMissing] = useState<{ items: boolean; option: boolean }>({ items: false, option: false });
  const stepRef = useRef<HTMLHeadingElement>(null);
  const consequenceRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const id = useId();

  useEffect(() => {
    if (decided) consequenceRef.current?.focus();
  }, [decided]);
  useEffect(() => {
    if (moved.current) stepRef.current?.focus();
  }, [stageId]);

  const byId = (wanted: string | null) => definition.stages.find((s) => s.id === wanted);
  const stage = byId(stageId);

  function decide(e: FormEvent) {
    e.preventDefault();
    if (!stage) return;
    const gaps = { items: stage.items.length > 0 && itemIds.length === 0, option: stage.isDecisionPoint && !optionId };
    setMissing(gaps);
    if (gaps.items || gaps.option) {
      document.getElementById(gaps.items ? `${id}-items` : `${id}-options`)?.focus();
      return;
    }
    setLog((entries) => [...entries, { stageId: stage.id, optionId, selectedItemIds: itemIds }]);
    setDecided(true);
  }

  function goTo(next: string | null) {
    moved.current = true;
    setStageId(next);
    setOptionId(null);
    setItemIds([]);
    setDecided(false);
  }

  if (!stage) {
    return (
      <section aria-labelledby={`${id}-debrief`} className="rounded-lg border border-subtle bg-surface p-5" data-testid="study-debrief">
        <h2 id={`${id}-debrief`} ref={stepRef} tabIndex={-1} className="mb-3 text-2xl font-semibold">
          Debrief
        </h2>
        <h3 className="mb-2 text-lg font-semibold">Your path</h3>
        <StepLog log={log} stageOf={byId} />
        <h3 className="mb-2 text-lg font-semibold">What to take away</h3>
        <ul className="mb-4 list-disc space-y-1 pl-6">
          {study.debrief.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
        {study.links.length > 0 ? (
          <>
            <h3 className="mb-2 text-lg font-semibold">Go further</h3>
            <ul className="mb-4 list-disc space-y-1 pl-6">
              {study.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <Scoring study={study} log={log} signedIn={signedIn} here={here} />
        <button
          type="button"
          className={`${secondaryButton} mt-6`}
          onClick={() => {
            setLog([]);
            goTo(definition.startStageId);
          }}
        >
          Work through it again
        </button>
      </section>
    );
  }

  const picked = stage.options.find((o) => o.id === optionId);
  const next = stage.isDecisionPoint ? (picked?.nextStageId ?? null) : stage.nextStageId;
  return (
    <section aria-labelledby={`${id}-step`} className="rounded-lg border border-subtle bg-surface p-5" data-testid="study-step">
      <p className="mb-1 text-sm text-ink-secondary">Decision {decided ? log.length : log.length + 1}</p>
      <h2 id={`${id}-step`} ref={stepRef} tabIndex={-1} className="mb-3 text-2xl font-semibold">
        {stage.title}
      </h2>
      <div className="mb-4 space-y-2">
        {(stage.situation ?? []).map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <Facts title="What you know" facts={stage.infoAvailable} />
      <Facts title="What you do not know" facts={stage.infoUnknown} />

      <form onSubmit={decide} noValidate className="mt-6 space-y-6">
        {stage.items.length > 0 ? (
          <fieldset
            id={`${id}-items`}
            tabIndex={-1}
            aria-describedby={missing.items ? `${id}-items-error` : undefined}
            disabled={decided}
          >
            <legend className="mb-2 font-medium">{stage.itemPrompt ?? "Which of these matter most here?"} Choose the ones that matter; choosing everything scores lower.</legend>
            {missing.items ? (
              <p id={`${id}-items-error`} className="mb-2 font-semibold text-error" role="alert">
                Choose at least one.
              </p>
            ) : null}
            <div className="space-y-2">
              {stage.items.map((item) => (
                <label key={item.id} className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={itemIds.includes(item.id)}
                    onChange={(e) =>
                      setItemIds((ids) => (e.target.checked ? [...ids, item.id] : ids.filter((i) => i !== item.id)))
                    }
                    className="mt-1 h-5 w-5"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        {stage.isDecisionPoint ? (
          <fieldset
            id={`${id}-options`}
            tabIndex={-1}
            aria-describedby={missing.option ? `${id}-options-error` : undefined}
            disabled={decided}
          >
            <legend className="mb-2 font-medium">What do you do?</legend>
            {missing.option ? (
              <p id={`${id}-options-error`} className="mb-2 font-semibold text-error" role="alert">
                Choose an option.
              </p>
            ) : null}
            <div className="space-y-2">
              {stage.options.map((o) => (
                <label key={o.id} className="flex items-start gap-3">
                  <input
                    type="radio"
                    name={`${id}-${stage.id}`}
                    value={o.id}
                    checked={optionId === o.id}
                    onChange={() => setOptionId(o.id)}
                    className="mt-1 h-5 w-5"
                  />
                  <span>{o.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        {!decided ? (
          <button type="submit" className={primaryButton}>
            Decide
          </button>
        ) : null}
      </form>

      {decided ? (
        <div className="mt-4 border-l-4 border-subtle pl-3" data-testid="study-consequence">
          <h3 ref={consequenceRef} tabIndex={-1} className="mb-1 text-lg font-semibold">
            What happens
          </h3>
          {picked?.consequenceText ? <p className="mb-2">{picked.consequenceText}</p> : null}
          {picked?.tradeOffRevealed ? (
            <p className="mb-3">
              <strong>The trade-off:</strong> {picked.tradeOffRevealed}
            </p>
          ) : null}
          <button type="button" className={primaryButton} onClick={() => goTo(next)}>
            {next ? "Continue" : "See the debrief"}
          </button>
        </div>
      ) : null}

      {log.length > (decided ? 1 : 0) ? (
        <details className="mt-6" data-testid="study-log">
          <summary className="cursor-pointer font-medium">Your path so far</summary>
          <div className="mt-2">
            <StepLog log={log} stageOf={byId} />
          </div>
        </details>
      ) : null}
    </section>
  );
}

function Facts({ title, facts }: { title: string; facts: string[] | undefined }) {
  if (!facts || facts.length === 0) return null;
  return (
    <>
      <h3 className="mb-1 font-semibold">{title}</h3>
      <ul className="mb-3 list-disc space-y-1 pl-6">
        {facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
    </>
  );
}

function StepLog({ log, stageOf }: { log: CaseChoice[]; stageOf: (id: string) => Stage | undefined }) {
  return (
    <ol className="mb-4 list-decimal space-y-3 pl-6">
      {log.map((entry) => {
        const stage = stageOf(entry.stageId);
        const option = stage?.options.find((o) => o.id === entry.optionId);
        const reasons = stage?.items.filter((i) => entry.selectedItemIds.includes(i.id)) ?? [];
        return (
          <li key={entry.stageId}>
            <strong>{stage?.title}</strong>
            {option ? <span className="block">You chose: {option.text}</span> : null}
            {reasons.length > 0 ? (
              <span className="block text-sm text-ink-secondary">Because: {reasons.map((r) => r.label).join("; ")}</span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function Scoring({ study, log, signedIn, here }: { study: CaseStudy; log: CaseChoice[]; signedIn: boolean; here: string }) {
  const [result, setResult] = useState<ScoreCaseResult | null>(null);
  const [pending, start] = useTransition();
  const statusRef = useRef<HTMLDivElement>(null);
  const signedOut = !signedIn || result?.status === "signed_out";

  function score() {
    start(async () => {
      let r: ScoreCaseResult;
      try {
        r = await scoreCaseStudy(study.slug, study.definition.version, log);
      } catch {
        r = { status: "error" };
      }
      setResult(r);
      requestAnimationFrame(() => statusRef.current?.focus());
    });
  }

  return (
    <div className="rounded-lg border border-subtle bg-sunken p-4" data-testid="study-scoring">
      <h3 className="mb-2 text-lg font-semibold">Feedback on your reasons</h3>
      <div ref={statusRef} tabIndex={-1} role="status">
        {result?.status === "scored" ? <CaseFeedback feedback={result.feedback} /> : null}
        {result && result.status !== "scored" && result.status !== "signed_out" ? (
          <p className="mb-3 font-semibold">{MESSAGES[result.status]}</p>
        ) : null}
        {signedOut ? (
          <p>
            <Link href={`/auth/sign-in?next=${encodeURIComponent(here)}`}>Sign in</Link> and work through the case again to
            have your reasons scored. Your result is private to you.
          </p>
        ) : null}
      </div>
      {!signedOut && result?.status !== "scored" ? (
        <>
          <p className="mb-3">
            If you ask for a score, we store your choices and the result with your account. Only you can see them.
          </p>
          <button type="button" className={primaryButton} onClick={score} disabled={pending} aria-busy={pending || undefined}>
            {pending ? "Scoring…" : "Score my reasons"}
          </button>
        </>
      ) : null}
    </div>
  );
}

/** One line per rubric criterion. Says how the reasons did, never which ones count. */
export function CaseFeedback({ feedback }: { feedback: CriterionFeedback[] }) {
  return (
    <div data-testid="study-feedback">
      <dl className="space-y-3">
        {feedback.map((f) => (
          <div key={f.key}>
            <dt className="font-semibold">
              {f.name}: {f.level}
            </dt>
            <dd>
              {f.decision ? <span className="text-sm text-ink-secondary">{f.decision}. </span> : null}
              {f.meaning}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink-secondary">
        This is about the reasons you chose, not what you decided. The scoring is provisional until it is calibrated.
      </p>
    </div>
  );
}
