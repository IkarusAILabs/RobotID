import Link from "next/link";
import type { Ref } from "react";

/**
 * Neutral refusal (ADR-015; user_journeys.md J02): the same words for anyone the service
 * cannot serve. No cut-off, no countdown, no "come back when…", no retry hint.
 */
export function NotAvailableMessage({ headingRef }: { headingRef?: Ref<HTMLHeadingElement> }) {
  return (
    <section aria-labelledby="not-available-title" data-testid="age-screen-not-available" className="max-w-prose">
      <h2 id="not-available-title" ref={headingRef} tabIndex={-1} className="text-xl font-semibold mb-2">
        We can&apos;t create an account for you
      </h2>
      <p className="mb-4">You can still read public pages without an account.</p>
      <p>
        <Link href="/">Go to the home page</Link>
      </p>
    </section>
  );
}
