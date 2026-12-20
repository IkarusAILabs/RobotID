"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import {
  GUIDE_ROLES,
  GUIDE_ROLE_LABELS,
  GUIDE_ROLE_SUMMARIES,
  guideSteps,
  isGuideRole,
  type GuideRole,
} from "../../lib/studio/onboarding";
import { GUIDE_PROGRESS_KEY } from "../../lib/studio/guide-storage";
import { primaryButton, secondaryButton } from "../ui-classes";

const CHANGE_EVENT = "studio-guide-change";

interface Progress {
  step: Partial<Record<GuideRole, number>>;
  done: Partial<Record<GuideRole, string[]>>;
}

const EMPTY: Progress = { step: {}, done: {} };

/** Progress and the chosen role live in this browser only (localStorage and the URL hash). */
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("hashchange", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function storedText(): string | null {
  try {
    return window.localStorage.getItem(GUIDE_PROGRESS_KEY);
  } catch {
    return null;
  }
}

function parseProgress(text: string | null): Progress {
  try {
    const raw: unknown = JSON.parse(text ?? "null");
    if (raw && typeof raw === "object" && "step" in raw && "done" in raw) return raw as Progress;
  } catch {
    // Unreadable: start fresh.
  }
  return EMPTY;
}

let memory: string | null = null;

function writeProgress(next: Progress) {
  memory = JSON.stringify(next);
  try {
    window.localStorage.setItem(GUIDE_PROGRESS_KEY, memory);
  } catch {
    // Storage blocked: progress lasts for this visit only.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * Staff onboarding (/studio/guide): one step at a time for the chosen role, with progress
 * kept in this browser only (nothing is sent anywhere). Steps the server already knows are
 * done (account, role and, at aal2, two-step verification) start ticked.
 */
export function OnboardingFlow({ initialRole, knownDone }: { initialRole: GuideRole; knownDone: string[] }) {
  const text = useSyncExternalStore(subscribe, () => storedText() ?? memory, () => null);
  const hash = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const progress = useMemo(() => parseProgress(text), [text]);
  const role: GuideRole = isGuideRole(hash) ? hash : initialRole;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (moved.current) titleRef.current?.focus();
  }, [role, progress]);

  const steps = guideSteps(role);
  const total = steps.length;
  const firstOpen = Math.max(0, steps.findIndex((st) => !knownDone.includes(st.id)));
  const index = Math.min(progress.step[role] ?? firstOpen, total);
  const doneSet = new Set([...knownDone, ...(progress.done[role] ?? [])]);
  const doneCount = steps.filter((s) => doneSet.has(s.id)).length;

  function save(next: Progress) {
    writeProgress(next);
  }

  function goTo(i: number) {
    moved.current = true;
    save({ ...progress, step: { ...progress.step, [role]: Math.max(0, Math.min(i, total)) } });
  }

  function setDone(id: string, value: boolean) {
    const list = new Set(progress.done[role] ?? []);
    if (value) list.add(id);
    else list.delete(id);
    return { ...progress.done, [role]: [...list] };
  }

  function chooseRole(next: GuideRole) {
    moved.current = false;
    window.history.replaceState(null, "", `#${next}`);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  const current = steps[index];

  return (
    <div>
      <div role="group" aria-label="Choose a role" className="mb-8 grid gap-3 sm:grid-cols-3">
        {GUIDE_ROLES.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={r === role}
            onClick={() => chooseRole(r)}
            className={`min-h-11 rounded-lg border-2 p-4 text-left ${
              r === role ? "border-accent bg-accent-subtle" : "border-subtle bg-surface hover:border-control"
            }`}
          >
            <span className="block text-lg font-semibold">{GUIDE_ROLE_LABELS[r]}</span>
            <span className="block text-sm text-ink-secondary">{GUIDE_ROLE_SUMMARIES[r]}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-8 md:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label={`${GUIDE_ROLE_LABELS[role]} steps`}>
          <div className="mb-3">
            <div className="h-2.5 overflow-hidden rounded-full bg-sunken">
              <div className="h-full rounded-full bg-success" style={{ width: `${(100 * doneCount) / total}%` }} />
            </div>
            <p className="mt-1 text-sm text-ink-secondary" data-testid="guide-progress">
              {doneCount} of {total} steps done
            </p>
          </div>
          <ol className="space-y-1">
            {steps.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-current={i === index ? "step" : undefined}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left ${
                    i === index ? "bg-accent-subtle font-semibold" : "hover:bg-sunken"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`grid h-7 w-7 flex-none place-items-center rounded-full border-2 text-sm font-bold ${
                      doneSet.has(s.id) ? "border-success bg-success text-on-accent" : "border-subtle"
                    }`}
                  >
                    {doneSet.has(s.id) ? "✓" : i + 1}
                  </span>
                  <span>
                    {s.title}
                    {doneSet.has(s.id) ? <span className="sr-only"> (done)</span> : null}
                  </span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => goTo(total)}
                aria-current={index === total ? "step" : undefined}
                className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left ${
                  index === total ? "bg-accent-subtle font-semibold" : "hover:bg-sunken"
                }`}
              >
                <span aria-hidden="true" className="grid h-7 w-7 flex-none place-items-center rounded-full border-2 border-subtle text-sm">
                  ★
                </span>
                You&apos;re ready
              </button>
            </li>
          </ol>
        </nav>

        <section aria-labelledby="guide-step-title" className="rounded-lg border border-subtle bg-surface p-5 md:p-7" data-testid="guide-step">
          {current ? (
            <>
              <p className="text-sm text-ink-secondary">
                {GUIDE_ROLE_LABELS[role]} · step {index + 1} of {total}
              </p>
              <h2 id="guide-step-title" ref={titleRef} tabIndex={-1} className="mb-1 text-2xl font-semibold">
                {current.title}
              </h2>
              <p className="mb-4 text-ink-secondary">{current.why}</p>
              <p className="mb-4">
                <span className="font-semibold">Where: </span>
                {current.whereHref ? <Link href={current.whereHref}>{current.where}</Link> : current.where}
              </p>
              <ol className="mb-4 list-decimal space-y-2 pl-6">
                {current.actions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ol>
              {current.code ? (
                <pre className="mb-4 overflow-x-auto rounded bg-sunken p-3 text-sm">
                  <code>{current.code}</code>
                </pre>
              ) : null}
              <p className="mb-3 rounded-lg bg-success-bg p-3">
                <strong className="block text-success">Done when</strong>
                {current.done}
              </p>
              {current.tip ? (
                <p className="mb-3 rounded-lg bg-sunken p-3">
                  <strong className="block">Good to know</strong>
                  {current.tip}
                </p>
              ) : null}
              {current.cannot ? (
                <p className="mb-3 rounded-lg bg-error-bg p-3">
                  <strong className="block text-error">You can&apos;t</strong>
                  {current.cannot}
                </p>
              ) : null}
              <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border-2 border-subtle p-3">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={doneSet.has(current.id)}
                  disabled={knownDone.includes(current.id)}
                  onChange={(e) => save({ ...progress, done: setDone(current.id, e.target.checked) })}
                />
                {knownDone.includes(current.id) ? "Done: the Studio can see this is set up" : "I've done this"}
              </label>
              <div className="mt-6 flex flex-wrap justify-between gap-3">
                <button type="button" className={secondaryButton} onClick={() => goTo(index - 1)} disabled={index === 0}>
                  Back
                </button>
                <button
                  type="button"
                  className={primaryButton}
                  onClick={() => {
                    moved.current = true;
                    save({ step: { ...progress.step, [role]: index + 1 }, done: setDone(current.id, true) });
                  }}
                >
                  {index === total - 1 ? "Finish" : "Done, next step"}
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 id="guide-step-title" ref={titleRef} tabIndex={-1} className="mb-2 text-2xl font-semibold">
                {doneCount === total ? "You're ready" : "Nearly there"}
              </h2>
              {doneCount === total ? (
                <p className="mb-4">
                  You have everything you need as {role === "admin" ? "an admin" : `a ${GUIDE_ROLE_LABELS[role].toLowerCase()}`}. The
                  reference below answers most questions later.
                </p>
              ) : (
                <>
                  <p className="mb-2">Still to tick:</p>
                  <ul className="mb-4 list-disc pl-6">
                    {steps.map((s, i) =>
                      doneSet.has(s.id) ? null : (
                        <li key={s.id}>
                          <button type="button" className="text-left text-accent underline" onClick={() => goTo(i)}>
                            {s.title}
                          </button>
                        </li>
                      ),
                    )}
                  </ul>
                </>
              )}
              <div className="flex flex-wrap gap-3">
                <button type="button" className={secondaryButton} onClick={() => goTo(total - 1)}>
                  Back
                </button>
                <Link href="/studio" className={primaryButton}>
                  Go to the Studio
                </Link>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
