"use client";

import Link from "next/link";
import { useState } from "react";
import { filterSafeguards, kindLabel, SAFEGUARD_KINDS, type IndexedSafeguard, type SafeguardFilter } from "../../lib/dreams/safeguard-filter";

const select = "h-11 w-full rounded border-2 border-control bg-surface px-2 text-ink";

/** The list, complete without JavaScript, and two filters. Nothing about the choice is stored or sent. */
export function SafeguardIndex({ items }: { items: readonly IndexedSafeguard[] }) {
  const [filter, setFilter] = useState<SafeguardFilter>({ kind: "", state: "" });
  const shown = filterSafeguards(items, filter);
  return (
    <>
      <div className="mb-4 grid max-w-2xl gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="safeguard-kind" className="mb-1 block font-medium">
            Kind of safeguard
          </label>
          <select id="safeguard-kind" className={select} value={filter.kind} onChange={(e) => setFilter({ ...filter, kind: e.target.value })}>
            <option value="">All kinds</option>
            {SAFEGUARD_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="safeguard-state" className="mb-1 block font-medium">
            Does it exist?
          </label>
          <select
            id="safeguard-state"
            className={select}
            value={filter.state}
            onChange={(e) => setFilter({ ...filter, state: e.target.value as SafeguardFilter["state"] })}
          >
            <option value="">All</option>
            <option value="today">Exists today</option>
            <option value="proposal">Fictional design proposal</option>
          </select>
        </div>
      </div>
      <p role="status" className="mb-4 text-sm text-ink-secondary">
        Showing {shown.length} of {items.length}.{shown.length === 0 ? " Choose another kind, or show all." : ""}
      </p>
      <ul className="grid gap-4 md:grid-cols-2" data-testid="safeguard-index">
        {shown.map((s) => (
          <li key={s.key} className="ds-card">
            <p className="ds-card__meta">
              {kindLabel(s.type)} · {s.exists_today ? "Exists today" : "Fictional design proposal"}
            </p>
            <h3 className="mb-2 font-semibold">{s.response}</h3>
            <p className="text-sm">Who acts: {s.actor}</p>
            {s.reference ? <p className="text-sm">Reference: {s.reference}</p> : null}
            <p className="text-sm">
              From {s.concepts.length === 1 ? "the fictional concept" : "the fictional concepts"}{" "}
              {s.concepts.map((c, i) => (
                <span key={c.href}>
                  {i > 0 ? ", " : null}
                  <Link href={c.href}>{c.name}</Link>
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
