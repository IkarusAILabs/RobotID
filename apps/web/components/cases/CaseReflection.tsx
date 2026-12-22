"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { saveCaseReflection } from "../../app/case-studies/actions";
import type { SaveReflectionResult } from "../../lib/cases/studies";
import { primaryButton, secondaryButton } from "../ui-classes";

const MAX = 4000;

const MESSAGES: Record<SaveReflectionResult["status"], string> = {
  saved: "Saved. Only you can see it.",
  deleted: "Deleted. If any text is still in the box, it is gone when you leave this page unless you save it again.",
  signed_out: "You are signed out, so this was not saved. Copy your text, then sign in again.",
  unavailable: "This case is no longer published, so new notes cannot be saved.",
  invalid: "That note is too long. Use at most 4,000 characters.",
  error: "We couldn't save that just now. Your text is still here; please try again in a moment.",
};

/** CSE-04: a private note on a case. Never scored; the reader can change or delete it. */
export function CaseReflection({
  slug,
  saved,
  onSaved,
}: {
  slug: string;
  saved: string | null;
  onSaved: (text: string | null) => void;
}) {
  const id = useId();
  const [text, setText] = useState(saved ?? "");
  const [status, setStatus] = useState<SaveReflectionResult["status"] | null>(null);
  const [pending, start] = useTransition();

  function send(body: string) {
    start(async () => {
      let result: SaveReflectionResult;
      try {
        result = await saveCaseReflection(slug, body);
      } catch {
        result = { status: "error" };
      }
      setStatus(result.status);
      if (result.status === "saved") onSaved(body);
      if (result.status === "deleted") onSaved(null);
    });
  }

  return (
    <form
      className="mt-6 rounded-lg border border-subtle bg-sunken p-4"
      data-testid="study-reflection"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        send(text);
      }}
    >
      <h3 className="mb-2 text-lg font-semibold">Your reflection (optional, not scored)</h3>
      <label htmlFor={`${id}-text`} className="mb-1 block font-medium">
        What would you do differently, and what would you want to know first?
      </label>
      <p id={`${id}-help`} className="mb-2 text-sm text-ink-secondary">
        Private to you and never scored. Please leave out names and anything confidential about your work. Up to 4,000
        characters.
      </p>
      <textarea
        id={`${id}-text`}
        aria-describedby={`${id}-help`}
        rows={6}
        maxLength={MAX}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setStatus(null);
        }}
        className="w-full rounded border-2 border-control bg-surface p-2 text-ink"
      />
      <p role="status" className="my-2 min-h-6 font-semibold">
        {status ? MESSAGES[status] : ""}
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={primaryButton} disabled={pending || text.trim() === ""} aria-busy={pending || undefined}>
          {pending ? "Saving…" : "Save my note"}
        </button>
        {saved !== null ? (
          <button type="button" className={secondaryButton} disabled={pending} onClick={() => send("")}>
            Delete my note
          </button>
        ) : null}
      </div>
    </form>
  );
}
