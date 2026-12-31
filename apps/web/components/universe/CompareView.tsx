"use client";

import Link from "next/link";
import { useId, useMemo, useState, type ChangeEvent } from "react";
import { useSearchParams } from "next/navigation";
import { EvidenceClassChip, LastVerified, MaturityLabel } from "@platform/ui";
import { claimValueText } from "../../lib/profile/format";
import type { ProfileSnapshot } from "../../lib/profile/snapshot";
import {
  buildRows,
  canCompare,
  compareHref,
  differs,
  idsFromParams,
  MAX_COMPARE,
  MIN_COMPARE,
  resolveColumns,
} from "../../lib/universe/compare";

/** S-05 Compare. The URL (`?ids=a,b,c`) is the only state, so a comparison can be shared. */
export function CompareView({ profiles }: { profiles: ProfileSnapshot[] }) {
  const params = useSearchParams();
  const slugs = useMemo(() => idsFromParams(new URLSearchParams(params.toString())), [params]);
  return <CompareBody profiles={profiles} slugs={slugs} interactive />;
}

export function CompareBody({
  profiles,
  slugs,
  interactive = false,
}: {
  profiles: ProfileSnapshot[];
  slugs: string[];
  interactive?: boolean;
}) {
  const id = useId();
  const [diffOnly, setDiffOnly] = useState(false);
  const options = useMemo(
    () => profiles.filter(canCompare).sort((a, b) => a.name.localeCompare(b.name, "en-GB")),
    [profiles],
  );
  const columns = useMemo(() => resolveColumns(profiles, slugs), [profiles, slugs]);
  const rows = useMemo(() => buildRows(columns), [columns]);
  const shown = diffOnly ? rows.filter((r) => r.alwaysShow || differs(r)) : rows;
  const ready = columns.filter((c) => c.kind === "profile").length >= MIN_COMPARE;

  function go(next: string[]) {
    window.history.replaceState(null, "", compareHref(next));
  }

  const names = columns.map((c) => (c.kind === "profile" ? c.profile.name : c.slug));
  const control = "h-11 w-full rounded border-2 border-control bg-surface px-2 text-ink";

  return (
    <div>
      <form
        method="get"
        action="/universe/compare"
        className="ds-glass mb-8 grid gap-4 p-4 sm:grid-cols-3"
        data-testid="compare-picker"
      >
        {["a", "b", "c"].map((key, i) => (
          <label key={key} className="flex flex-col gap-1 text-sm" htmlFor={`${id}-${key}`}>
            {i < MIN_COMPARE ? `Robot ${i + 1}` : `Robot ${i + 1} (optional)`}
            <select
              id={`${id}-${key}`}
              name={key}
              className={control}
              {...(interactive
                ? {
                    value: slugs[i] ?? "",
                    onChange: (e: ChangeEvent<HTMLSelectElement>) => {
                      const next = [...slugs];
                      next[i] = e.target.value;
                      go(next.filter(Boolean));
                    },
                  }
                : { defaultValue: slugs[i] ?? "" })}
            >
              <option value="">Choose a robot</option>
              {options.map((p) => (
                <option
                  key={p.slug}
                  value={p.slug}
                  disabled={slugs.includes(p.slug) && slugs[i] !== p.slug}
                >
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        ))}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
          <button type="submit" className="ds-btn ds-btn--primary">
            Compare
          </button>
          <p className="text-sm text-ink-secondary">
            Up to {MAX_COMPARE} robots. Speculative concepts cannot be compared. There is no score
            and no winner.
          </p>
        </div>
      </form>

      {!ready ? (
        <p className="featured-empty max-w-3xl" data-testid="compare-empty">
          Choose at least two published robots to compare them side by side.
        </p>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-3">
            <input
              id={`${id}-diff`}
              type="checkbox"
              className="h-6 w-6 accent-accent"
              checked={diffOnly}
              onChange={(e) => setDiffOnly(e.target.checked)}
            />
            <label htmlFor={`${id}-diff`}>
              Show differences only (limitations and autonomy always stay)
            </label>
          </div>
          <div
            className="overflow-x-auto"
            role="region"
            aria-labelledby={`${id}-caption`}
            tabIndex={0}
            data-testid="compare-table"
          >
            <table className="compare-table">
              <caption id={`${id}-caption`} className="sr-only">
                Comparison of {names.join(", ")}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Attribute</th>
                  {columns.map((c, i) => (
                    <th key={c.slug} scope="col">
                      {c.kind === "profile" ? (
                        <div className="grid gap-1">
                          <Link href={`/universe/${c.slug}`}>{c.profile.name}</Link>
                          {c.profile.maturity ? (
                            <MaturityLabel
                              maturity={c.profile.maturity}
                              discontinued={c.profile.deploymentStatusDiscontinued}
                            />
                          ) : null}
                          {c.profile.lastVerified ? (
                            <LastVerified date={c.profile.lastVerified} />
                          ) : null}
                        </div>
                      ) : (
                        <span>
                          {c.reason === "speculative"
                            ? "Speculative concepts cannot be compared"
                            : `Not found: ${c.slug}`}
                        </span>
                      )}
                      {interactive ? (
                        <button
                          type="button"
                          className="ds-btn ds-btn--ghost ds-btn--small mt-2"
                          onClick={() => go(slugs.filter((_, j) => j !== i))}
                          aria-label={`Remove ${names[i]} from the comparison`}
                        >
                          Remove
                        </button>
                      ) : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={row.key}>
                    <th scope="row">{row.label}</th>
                    {row.cells.map((cell, i) => (
                      <td key={i}>
                        {cell === null ? null : cell.claims.length > 0 ? (
                          <>
                            {cell.conflict ? (
                              <p className="mb-1 text-sm font-semibold">Published values differ</p>
                            ) : null}
                            <ul className="grid gap-2">
                              {cell.claims.map((c) => (
                                <li key={c.id}>
                                  <span>{claimValueText(c)}</span>{" "}
                                  <EvidenceClassChip evidenceClass={c.evidenceClass} />
                                  {c.disputed ? (
                                    <span className="font-semibold"> Disputed</span>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          </>
                        ) : cell.text ? (
                          cell.text
                        ) : (
                          <span className="text-ink-secondary">Not published</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-ink-secondary">
            Values are what each published profile records, with its evidence class. Open a robot to
            read the sources, and what is documented about its safety standards, which we do not compare.
          </p>
        </>
      )}
    </div>
  );
}
