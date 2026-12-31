import Link from "next/link";
import type { ReactNode } from "react";

/**
 * PRF-03: a content note folded to one line, for readers who turned full notes off. It can always
 * be opened. Hidden by CSS unless that choice is on (experience.css, .note-line), so pages stay
 * the same for everyone and need no script.
 */
export function ContentNoteLine({ children }: { children: ReactNode }) {
  return (
    <details className="note-line mb-4 rounded-lg border border-subtle bg-surface p-4" data-testid="content-note-line">
      <summary className="cursor-pointer font-medium">Content note</summary>
      <div className="mt-2 space-y-2">{children}</div>
      <p className="mt-2 text-sm text-ink-secondary">
        Notes are folded because of a setting on this device. <Link href="/profile#display-title">Change it</Link>.
      </p>
    </details>
  );
}
