import { formatLongDate } from "@platform/ui";
import type { ProfileVersion } from "../../lib/profile/history";
import { propertyLabel } from "../../lib/profile/properties";

const date = (iso: string) => formatLongDate(iso) ?? iso;

/** EVD-03: every published version, with the values it replaced and when they were published. */
export function VersionHistory({ versions }: { versions: readonly ProfileVersion[] }) {
  return (
    <section aria-labelledby="history" className="mb-8 max-w-prose" data-testid="profile-history">
      <h2 id="history" className="mb-2 scroll-mt-24 text-2xl font-semibold">
        Version history
      </h2>
      <p className="mb-4 text-ink-secondary">
        Values we no longer publish stay listed here with the dates they were shown. Do not use them as current facts.
      </p>
      <ol className="space-y-4" reversed>
        {versions.map((v) => (
          <li key={v.versionNo} value={v.versionNo} className="ml-6 list-decimal">
            <p className="font-semibold">Published {date(v.publishedOn)}</p>
            {v.versionNo === 1 ? <p>First version.</p> : null}
            {v.statusChange ? (
              <p>
                Deployment status changed from {v.statusChange.from} to {v.statusChange.to}.
              </p>
            ) : null}
            {v.retired.length > 0 ? (
              <>
                <p className="mt-1">No longer published:</p>
                <ul className="list-disc space-y-1 pl-6">
                  {v.retired.map((c) => (
                    <li key={c.id} data-testid="retired-claim">
                      {propertyLabel(c.property)}: {c.value ?? "a disputed allegation, not repeated here"} (published{" "}
                      {date(c.publishedFrom)} to {date(v.publishedOn)})
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {v.added.length > 0 ? (
              <>
                <p className="mt-1">Added:</p>
                <ul className="list-disc space-y-1 pl-6">
                  {v.added.map((c) => (
                    <li key={c.id}>
                      {propertyLabel(c.property)}: {c.value}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {v.versionNo > 1 && !v.statusChange && v.retired.length + v.added.length === 0 ? (
              <p>No claim was added or removed; other details or check dates were updated.</p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
