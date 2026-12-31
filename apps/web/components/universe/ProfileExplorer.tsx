"use client";

import { useId, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { evidenceClassText, EVIDENCE_CLASSES, MATURITY_LEVELS, maturityText } from "@platform/ui";
import type { ProfileSnapshot } from "../../lib/profile/snapshot";
import { CATEGORIES } from "../../lib/universe/categories";
import {
  EMPTY_FILTER,
  filterProfiles,
  isEmptyFilter,
  parseFilter,
  serializeFilter,
  statusOptions,
  type UniverseFilter,
} from "../../lib/universe/filter";
import { ProfileCard } from "./ProfileCard";

/**
 * CAT-01/CAT-02: search and filter the published profiles in the browser, so /universe stays a
 * static page. The filter lives in the URL (replaceState) so a filtered view can be shared.
 * Results are sorted by name only; there is deliberately no danger or ranking sort.
 */
export function ProfileExplorer({ profiles }: { profiles: ProfileSnapshot[] }) {
  const id = useId();
  const params = useSearchParams();
  const filter = useMemo(() => parseFilter(new URLSearchParams(params.toString())), [params]);
  const statuses = useMemo(() => statusOptions(profiles), [profiles]);
  const results = useMemo(() => filterProfiles(profiles, filter), [profiles, filter]);

  // Next keeps useSearchParams in step with history.replaceState, so the URL is the only state.
  function update(next: Partial<UniverseFilter>) {
    const f = { ...filter, ...next };
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${serializeFilter(f)}${window.location.hash}`,
    );
  }

  const field = "flex flex-col gap-1 text-sm";
  const control = "h-11 w-full rounded border-2 border-control bg-surface px-2 text-ink";

  return (
    <div>
      <form
        role="search"
        aria-label="Search and filter robot profiles"
        className="ds-glass mb-6 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-6"
        onSubmit={(e) => e.preventDefault()}
        data-testid="universe-filters"
      >
        <label className={`${field} lg:col-span-2`} htmlFor={`${id}-q`}>
          Search by name, maker or kind
          <input
            id={`${id}-q`}
            className={control}
            type="search"
            maxLength={80}
            value={filter.q}
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>
        <label className={field} htmlFor={`${id}-category`}>
          Category
          <select
            id={`${id}-category`}
            className={control}
            value={filter.category ?? ""}
            onChange={(e) =>
              update({ category: (e.target.value || null) as UniverseFilter["category"] })
            }
          >
            <option value="">All</option>
            {CATEGORIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className={field} htmlFor={`${id}-maturity`}>
          Maturity
          <select
            id={`${id}-maturity`}
            className={control}
            value={filter.maturity ?? ""}
            onChange={(e) =>
              update({ maturity: (e.target.value || null) as UniverseFilter["maturity"] })
            }
          >
            <option value="">All</option>
            {MATURITY_LEVELS.map((m) => (
              <option key={m} value={m}>
                {maturityText[m]}
              </option>
            ))}
          </select>
        </label>
        <label className={field} htmlFor={`${id}-status`}>
          Deployment status
          <select
            id={`${id}-status`}
            className={control}
            value={filter.status ?? ""}
            onChange={(e) => update({ status: e.target.value || null })}
          >
            <option value="">All</option>
            {statuses.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className={field} htmlFor={`${id}-evidence`}>
          Has evidence of type
          <select
            id={`${id}-evidence`}
            className={control}
            value={filter.evidence ?? ""}
            onChange={(e) =>
              update({ evidence: (e.target.value || null) as UniverseFilter["evidence"] })
            }
          >
            <option value="">Any</option>
            {EVIDENCE_CLASSES.map((c) => (
              <option key={c} value={c}>
                {evidenceClassText[c].name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-6">
          <p
            role="status"
            aria-live="polite"
            className="text-sm"
            data-testid="universe-result-count"
          >
            {results.length} of {profiles.length} {profiles.length === 1 ? "profile" : "profiles"},
            sorted by name
          </p>
          {!isEmptyFilter(filter) ? (
            <button
              type="button"
              className="ds-btn ds-btn--ghost"
              onClick={() => update(EMPTY_FILTER)}
            >
              Clear search and filters
            </button>
          ) : null}
        </div>
      </form>

      {results.length > 0 ? (
        <ProfileList profiles={results} />
      ) : (
        <p className="featured-empty max-w-3xl" data-testid="universe-no-match">
          No published profile matches. Try fewer filters, or check the spelling.
        </p>
      )}
    </div>
  );
}

/** The plain list: the explorer's results, and the Suspense fallback before hydration or without JavaScript. */
export function ProfileList({ profiles }: { profiles: ProfileSnapshot[] }) {
  return (
    <ul
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      aria-label="Published evidence profiles"
    >
      {profiles.map((p) => (
        <li key={p.slug}>
          <ProfileCard profile={p} />
        </li>
      ))}
    </ul>
  );
}
