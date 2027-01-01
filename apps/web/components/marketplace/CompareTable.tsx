import Link from "next/link";
import type { Section } from "../../lib/marketplace/compare";
import { AssuranceLabel } from "./ClaimParts";
import { MISSING } from "./Facts";

/** One table for each section, so that a heading leads to each and a long page can be skipped through. */
export function CompareTable({ sections, columns }: { sections: readonly Section[]; columns: readonly { slug: string; name: string }[] }) {
  return sections.map((s) => (
    <section key={s.id} aria-labelledby={`${s.id}-title`} className="mb-10" data-testid={`compare-${s.id}`}>
      <h2 id={`${s.id}-title`} className="mb-2 text-2xl font-semibold">
        {s.title}
      </h2>
      <p className="mb-3 max-w-prose text-sm text-ink-secondary">{s.note}</p>
      {/* Focusable, so that a keyboard can scroll it sideways on a small screen. */}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`${s.title}: table`}>
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col">What</th>
              {columns.map((c) => (
                <th key={c.slug} scope="col" className="break-words">
                  <Link href={`/solutions/${c.slug}`}>{c.name}</Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.rows.map((r, i) => (
              <tr key={i}>
                <th scope="row">{r.name}</th>
                {r.cells.map((cells, n) => (
                  <td key={columns[n]?.slug ?? n}>
                    {cells.length === 0 ? (
                      <span className="text-ink-secondary">{MISSING}</span>
                    ) : (
                      <ul className="grid gap-2">
                        {cells.map((c, k) => (
                          <li key={k} className="whitespace-pre-line break-words">
                            {c.label !== undefined ? <AssuranceLabel label={c.label} /> : null} {c.text}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  ));
}
