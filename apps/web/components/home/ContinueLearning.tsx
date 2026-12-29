"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { hasSessionCookie } from "../../lib/auth/account-nav";
import { parseContinueAnswer, type ContinueAnswer } from "../../lib/learning/continue-card";

const noSubscribe = () => () => {};

/**
 * "Continue learning" (HOME-02): the signed-in reader's next step. The home page is static and
 * shared, so nothing about a reader is in its HTML. The card appears only in a browser with a
 * session cookie, and goes away if the server says the session has ended. If the step can't be
 * loaded, it still links to My Journey.
 */
export function ContinueLearning() {
  const hasCookie = useSyncExternalStore(noSubscribe, () => hasSessionCookie(document.cookie), () => false);
  const [answer, setAnswer] = useState<ContinueAnswer | null>(null);

  useEffect(() => {
    if (!hasCookie) return;
    const controller = new AbortController();
    fetch("/journey/next", { cache: "no-store", credentials: "same-origin", signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: unknown) => setAnswer(parseContinueAnswer(body)))
      .catch(() => {});
    return () => controller.abort();
  }, [hasCookie]);

  if (!hasCookie || answer?.signedIn === false) return null;
  const step = answer?.step ?? null;
  return (
    <section aria-labelledby="continue-title" className="pt-10" data-testid="continue-learning">
      <div className="ds-card ds-card--amber max-w-3xl">
        <h2 id="continue-title" className="ds-card__meta">
          Continue learning
        </h2>
        {step ? (
          <>
            <h3 className="text-xl font-semibold">{step.title}</h3>
            <p className="mb-3">{step.text}</p>
          </>
        ) : (
          <p className="mb-3">See your saved answers, checks and levels, and choose what to do next.</p>
        )}
        <p className="flex flex-wrap gap-3">
          {step ? (
            <Link href={step.href} className="ds-btn ds-btn--amber">
              {step.action}
            </Link>
          ) : null}
          <Link href="/journey" className="ds-btn ds-btn--ghost">
            Open My Journey
          </Link>
        </p>
      </div>
    </section>
  );
}
