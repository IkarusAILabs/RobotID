import type { Metadata } from "next";
import Link from "next/link";
import { brand, EvidenceClassChip } from "@platform/ui";
import { card, notice } from "../../components/ui-classes";
import { formatDay, loadCorrections } from "../../lib/corrections";
import { changesByMonth, coverage, monthName, statusBoard, type MonthOfChanges } from "../../lib/observatory";
import { loadPublishedChanges } from "../../lib/published-changes";
import { loadPublishedProfiles } from "../../lib/published-profiles";
import { pageMetadata } from "../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Observatory",
  description: "What changed in our published robot profiles, where each robot stands, and what we have not covered yet.",
  path: "/observatory",
  siteName: brand.productName,
});

/** Static, refreshed with the catalogue. */
export const revalidate = 300;

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

function Month({ m, profiles, claims }: { m: MonthOfChanges; profiles: number; claims: number }) {
  const claimLines = [
    { n: m.rechecked, text: `${many(m.rechecked, "claim")} checked again, of ${claims} published now` },
    { n: m.added, text: `${many(m.added, "claim")} added to existing profiles` },
    { n: m.retired, text: `${many(m.retired, "claim")} retired` },
  ].filter((l) => l.n > 0);
  const quiet =
    m.newProfiles.length + m.updates.length + m.corrections + m.withdrawals === 0;
  return (
    <section aria-labelledby={`month-${m.month}`} className={card} data-testid="observatory-month">
      <h3 id={`month-${m.month}`} className="mb-2 text-xl font-semibold">
        {monthName(m.month)}
      </h3>
      {quiet ? <p>Nothing has changed so far this month.</p> : null}
      <ul className="list-disc space-y-2 pl-6">
        {m.newProfiles.length > 0 ? (
          <li>
            {many(m.newProfiles.length, "new profile")}, of {profiles} published now:{" "}
            {m.newProfiles.map((p, i) => (
              <span key={p.slug}>
                {i > 0 ? ", " : ""}
                <Link href={`/universe/${p.slug}`}>{p.name}</Link>
              </span>
            ))}
          </li>
        ) : null}
        {m.updates.length > 0 ? (
          <li>
            {many(m.updates.length, "updated version")}:{" "}
            {m.updates.map((p, i) => (
              <span key={`${p.slug}-${p.version_no}`}>
                {i > 0 ? ", " : ""}
                <Link href={`/universe/${p.slug}`}>{p.name}</Link> (version {p.version_no})
              </span>
            ))}
          </li>
        ) : null}
        {claimLines.map((l) => (
          <li key={l.text}>{l.text}</li>
        ))}
        {m.statusChanges.map((s, i) => (
          <li key={`${s.slug}-${i}`}>
            <Link href={`/universe/${s.slug}`}>{s.name}</Link> moved from {s.from} to {s.to}
          </li>
        ))}
        {m.corrections + m.withdrawals > 0 ? (
          <li>
            {many(m.corrections, "correction")} and {many(m.withdrawals, "withdrawal")}:{" "}
            <Link href="/corrections">see the corrections log</Link>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

const cell = "border-b border-subtle px-3 py-2 text-left";

/** S-23 Observatory, first slice: changes, status board, coverage and gaps. */
export default async function ObservatoryPage() {
  const [loaded, changes, log] = await Promise.all([loadPublishedProfiles(), loadPublishedChanges(), loadCorrections()]);
  const profiles = loaded.kind === "ok" ? loaded.profiles : [];
  const today = new Date().toISOString().slice(0, 10);
  const c = coverage(profiles, today);
  const caption = (
    <p className={notice} data-testid="observatory-caption">
      Counts reflect what {brand.productName} has researched and verified, not the state of the world. A rising number of
      tracked systems is not evidence of increasing threat. Data as of {formatDay(today)}.
    </p>
  );

  return (
    <div>
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="ds-eyebrow">What we know, and what we don&rsquo;t</p>
          <h1 className="ds-title">Observatory</h1>
          <p className="ds-lede">
            What changed in our published profiles, where each robot stands, and what we have not covered yet.
          </p>
        </div>
      </header>

      {profiles.length === 0 ? (
        <p className="featured-empty max-w-3xl" data-testid="observatory-empty">
          {loaded.kind === "error"
            ? "We couldn’t load the profiles. Please try again later."
            : "There is nothing to report yet. Figures appear here once profiles are published."}
        </p>
      ) : (
        <>
          <nav aria-label="On this page" className="mb-6">
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              <li>
                <a href="#changes">What changed</a>
              </li>
              <li>
                <a href="#status">Where each robot stands</a>
              </li>
              <li>
                <a href="#coverage">Coverage and gaps</a>
              </li>
            </ul>
          </nav>

          <section aria-labelledby="changes" className="mb-12 max-w-3xl">
            <h2 id="changes" className="ds-title mb-4 scroll-mt-24 text-2xl">
              What changed
            </h2>
            {caption}
            {changes === null || log.kind !== "ok" ? (
              <p data-testid="observatory-changes-error">The list of changes could not be loaded. Please try again later.</p>
            ) : (
              <div className="grid gap-4">
                {changesByMonth(changes, log.entries, today).map((m) => (
                  <Month key={m.month} m={m} profiles={c.profiles} claims={c.claims} />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="status" className="mb-12">
            <h2 id="status" className="ds-title mb-4 scroll-mt-24 text-2xl">
              Where each robot stands
            </h2>
            <div className="max-w-3xl">
              {caption}
              <p className="mb-4">
                From each profile&rsquo;s sourced deployment status. The order is not a ranking, and robots can move in
                either direction.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" data-testid="observatory-board">
              {statusBoard(profiles).map((col) => (
                <section key={col.key} aria-labelledby={`status-${col.key}`} className={card}>
                  <h3 id={`status-${col.key}`} className="text-lg font-semibold">
                    {col.name}
                  </h3>
                  <p className="mb-2 text-sm text-ink-secondary">
                    {col.profiles.length} of {c.profiles} profiles
                  </p>
                  <ul className="space-y-1">
                    {col.profiles.map((p) => (
                      <li key={p.slug}>
                        <Link href={`/universe/${p.slug}`}>{p.name}</Link>
                        {p.deploymentStatus && p.deploymentStatus !== col.name ? (
                          <span className="text-sm text-ink-secondary"> ({p.deploymentStatus})</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>

          <section aria-labelledby="coverage" className="mb-12 max-w-3xl">
            <h2 id="coverage" className="ds-title mb-4 scroll-mt-24 text-2xl">
              Coverage and gaps
            </h2>
            {caption}
            <ul className="mb-6 list-disc space-y-2 pl-6" data-testid="observatory-gaps">
              <li>
                {c.emptyCategories} of {c.categories.length} categories have no published profile.
              </li>
              {c.unplaced.length > 0 ? (
                <li>
                  {c.unplaced.length} of {c.profiles} profiles are not in a category yet:{" "}
                  {c.unplaced.map((p, i) => (
                    <span key={p.slug}>
                      {i > 0 ? ", " : ""}
                      <Link href={`/universe/${p.slug}`}>{p.name}</Link>
                    </span>
                  ))}
                </li>
              ) : null}
              <li>
                {c.dated === 0
                  ? "No claim has a re-check date yet."
                  : `${c.overdue} of ${c.dated} dated claims are past their re-check date.`}{" "}
                <Link href="/methods">How the schedule works</Link>
              </li>
              <li data-testid="observatory-conflicts">
                {c.conflicts.length === 0 ? (
                  `None of the ${c.profiles} profiles publishes different values for one measurement.`
                ) : (
                  <>
                    Published values differ for {many(c.conflicts.length, "measurement")} across {c.profiles} profiles:{" "}
                    {c.conflicts.map((k, i) => (
                      <span key={`${k.slug}-${k.property}`}>
                        {i > 0 ? ", " : ""}
                        <Link href={`/universe/${k.slug}#conflict-${k.property}`}>
                          {k.name} ({k.label.toLowerCase()})
                        </Link>
                      </span>
                    ))}
                  </>
                )}{" "}
                <Link href="/methods#conflicting-values">How we show them</Link>
              </li>
            </ul>

            <table className="mb-8 w-full border-collapse tabular-nums">
              <caption className="mb-2 text-left font-semibold">
                Profiles by category (of {c.profiles}; a profile can be in more than one)
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={cell}>
                    Category
                  </th>
                  <th scope="col" className={cell}>
                    Profiles
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.categories.map((k) => (
                  <tr key={k.code}>
                    <th scope="row" className={`${cell} font-normal`}>
                      <Link href={`/universe/category/${k.code}`}>{k.name}</Link>
                    </th>
                    <td className={cell}>{k.count === 0 ? "None yet" : k.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <table className="w-full border-collapse tabular-nums">
              <caption className="mb-2 text-left font-semibold">What our claims rest on (of {c.claims} claims)</caption>
              <thead>
                <tr>
                  <th scope="col" className={cell}>
                    Evidence class
                  </th>
                  <th scope="col" className={cell}>
                    Claims
                  </th>
                </tr>
              </thead>
              <tbody>
                {c.evidence.map((e) => (
                  <tr key={e.evidenceClass}>
                    <th scope="row" className={`${cell} font-normal`}>
                      <EvidenceClassChip evidenceClass={e.evidenceClass} showName />
                    </th>
                    <td className={cell}>{e.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
