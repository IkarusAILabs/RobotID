"use client";

import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { primaryButton } from "../../components/ui-classes";
import { storePreferences, TEXT_SIZES, type DisplayPreferences } from "../../lib/preferences";
import { savePreferences, type PreferencesResult } from "./actions";

const initial: PreferencesResult = { status: "idle" };

/**
 * PRF-03: reduced motion, prefer 2D, content notes, text size. Opening this page refreshes this device's copy
 * from the account; saving updates both and applies the change at once.
 */
export function DisplayPreferencesForm({
  initialPreferences,
}: {
  initialPreferences: DisplayPreferences;
}) {
  const [state, formAction, isPending] = useActionState(savePreferences, initial);
  const [prefs, setPrefs] = useState(initialPreferences);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    storePreferences(initialPreferences);
  }, [initialPreferences]);

  useEffect(() => {
    if (state.status === "saved" && state.preferences) storePreferences(state.preferences);
    if (state.status === "error" || state.status === "invalid") summaryRef.current?.focus();
  }, [state]);

  const box = "mt-1 h-6 w-6 shrink-0 accent-accent";
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      data-testid="display-preferences"
    >
      {state.status === "error" || state.status === "invalid" ? (
        <ErrorSummary ref={summaryRef} title="Not saved" message={state.message} />
      ) : null}
      <div className="mb-4 flex items-start gap-3">
        <input
          id="pref-reduced-motion"
          name="reduced_motion"
          type="checkbox"
          value="yes"
          checked={prefs.reducedMotion}
          onChange={(e) => setPrefs({ ...prefs, reducedMotion: e.target.checked })}
          aria-describedby="pref-reduced-motion-hint"
          className={box}
        />
        <div>
          <label htmlFor="pref-reduced-motion" className="font-medium">
            Reduce motion
          </label>
          <p id="pref-reduced-motion-hint" className="text-sm text-ink-secondary">
            Turns off animations, the homepage intro and background movement, and makes camera moves
            instant. When not ticked, your device&apos;s own setting decides.
          </p>
        </div>
      </div>
      <div className="mb-4 flex items-start gap-3">
        <input
          id="pref-prefer-2d"
          name="prefer_2d"
          type="checkbox"
          value="yes"
          checked={prefs.prefer2d}
          onChange={(e) => setPrefs({ ...prefs, prefer2d: e.target.checked })}
          aria-describedby="pref-prefer-2d-hint"
          className={box}
        />
        <div>
          <label htmlFor="pref-prefer-2d" className="font-medium">
            Prefer 2D views
          </label>
          <p id="pref-prefer-2d-hint" className="text-sm text-ink-secondary">
            Shows drawn views instead of starting 3D scenes. You can still switch to 3D in the
            explorer.
          </p>
        </div>
      </div>
      <div className="mb-4 flex items-start gap-3">
        <input
          id="pref-content-notes"
          name="show_content_notes"
          type="checkbox"
          value="yes"
          checked={prefs.showContentNotes}
          onChange={(e) => setPrefs({ ...prefs, showContentNotes: e.target.checked })}
          aria-describedby="pref-content-notes-hint"
          className={box}
        />
        <div>
          <label htmlFor="pref-content-notes" className="font-medium">
            Show content notes in full
          </label>
          <p id="pref-content-notes-hint" className="text-sm text-ink-secondary">
            A content note tells you about distressing material before you reach it, and lets you skip it. When not
            ticked, robot pages and case studies start straight away, with the note folded to one line. Fictional
            concepts always show theirs in full.
          </p>
        </div>
      </div>
      <fieldset className="mb-4">
        <legend className="font-medium">Text size</legend>
        <div className="mt-2 flex flex-wrap gap-4">
          {TEXT_SIZES.map((t) => (
            <label key={t.value} className="flex items-center gap-2">
              <input
                type="radio"
                name="text_size"
                value={t.value}
                checked={prefs.textSize === t.value}
                onChange={() => setPrefs({ ...prefs, textSize: t.value })}
                className="h-5 w-5 accent-accent"
              />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={isPending} className={primaryButton}>
        {isPending ? "Saving…" : "Save display settings"}
      </button>
      <p role="status" className="mt-3 text-success" data-testid="preferences-status">
        {state.status === "saved" ? state.message : ""}
      </p>
    </form>
  );
}
