import Link from "next/link";
import type { OriginalSource } from "../../lib/profile/original-sources";

/** Every page the profile quotes, in one list, so readers can go to the originals (CAT-04). */
export function OriginalSources({ sources }: { sources: readonly OriginalSource[] }) {
  if (sources.length === 0) return null;
  return (
    <section aria-labelledby="sources-title" className="mb-8" data-testid="original-sources">
      <h2 id="sources-title" className="mb-2 scroll-mt-24 text-2xl font-semibold">
        Original sources
      </h2>
      <p className="mb-4 max-w-prose text-ink-secondary">
        The pages this profile quotes. They belong to their publishers and may have changed since we read them.{" "}
        <Link href="/methods#source-types">How we sort sources</Link>.
      </p>
      <ul className="grid gap-4">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} rel="noopener noreferrer" className="break-words font-medium">
              {s.title ?? s.url}
            </a>
            <span className="block text-sm">
              {s.publisher ? `${s.publisher}, ` : ""}
              {s.host}
              {s.type ? `. ${s.type.name}${s.type.stateLinked ? ", state-linked media" : ""}` : ""}
            </span>
            <span className="block text-sm text-ink-secondary">
              Quoted {s.quotes === 1 ? "once" : `${s.quotes} times`}
              {s.retrievedOn ? `, last read ${s.retrievedOn}` : ""}.
              {s.archivedUrl ? (
                <>
                  {" "}
                  <a href={s.archivedUrl} rel="noopener noreferrer">
                    Archived copy
                  </a>
                </>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
