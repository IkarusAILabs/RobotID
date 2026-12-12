import Link from "next/link";
import { formatDay, type CorrectionEntry } from "../lib/corrections";

/** Corrections and withdrawals, newest first (public.corrections_log). */
export function CorrectionsList({ entries, showName = true }: { entries: readonly CorrectionEntry[]; showName?: boolean }) {
  return (
    <ul className="space-y-3" data-testid="corrections-list">
      {entries.map((c) => {
        const day = formatDay(c.loggedOn);
        return (
          <li key={c.id} className="rounded-lg border border-subtle bg-surface p-4" data-testid="correction">
            <p className="mb-1 font-semibold">
              {c.kind === "withdrawal" ? "Withdrawn" : "Corrected"}
              {day ? `, ${day}` : ""}
              {showName ? (
                <>
                  {": "}
                  {c.kind === "correction" && c.slug ? <Link href={`/universe/${c.slug}`}>{c.name}</Link> : c.name}
                </>
              ) : null}
            </p>
            <p className="mb-1">{c.summary}</p>
            <p className="text-sm text-ink-secondary">
              {c.kind === "withdrawal"
                ? `Version ${c.correctedVersionNo ?? "?"} was taken off the site.`
                : `Version ${c.correctedVersionNo ?? "?"} was wrong; corrected in version ${c.newVersionNo ?? "?"}.`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
