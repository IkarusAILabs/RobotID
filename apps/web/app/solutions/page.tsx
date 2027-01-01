import type { Metadata } from "next";
import Link from "next/link";
import { MyReports } from "../../components/marketplace/ReportParts";
import { SearchFilters } from "../../components/marketplace/SearchFilters";
import { WorkspaceUnavailable } from "../../components/marketplace/WorkspaceChrome";
import { card, notice, primaryButton, secondaryButton, textInput } from "../../components/ui-classes";
import { formatDay } from "../../lib/learning/academy";
import { priceText } from "../../lib/marketplace/commercial";
import { countryName } from "../../lib/marketplace/countries";
import { parseFound, parseSearch, QUERY_MAX, searchHref, type Found, type Params, type Search } from "../../lib/marketplace/search";
import { loadListings, loadMyReports } from "../../lib/marketplace/session";
import { STAGE_LABELS } from "../../lib/marketplace/solutions";

export const metadata: Metadata = { title: "Robotics solutions", robots: { index: false, follow: false } };

/** /solutions: what is published, to search and filter. Until the marketplace opens, companies we invited and our staff read it. */
export default async function ListingsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const search = parseSearch(await searchParams);
  const { form } = search;
  const ctx = await loadListings(searchHref(form, { page: form.page }), (db) =>
    db.rpc("search_solutions", { p_query: form.q, p_filters: search.filters, p_page: form.page }),
  );
  const found = ctx.kind === "ok" ? parseFound(ctx.data) : null;
  if (ctx.kind !== "ok" || !found) {
    return <WorkspaceUnavailable kind={ctx.kind === "not_configured" ? "not_configured" : "failed"} title="Robotics solutions" />;
  }
  const reports = await loadMyReports(ctx.supabase);
  const searching = form.q !== "" || search.used > 0;
  const problems = found.choices.filter((c) => c.kind === "problem" && c.listings > 0);
  return (
    <div>
      <h1 className="mb-2 text-3xl font-semibold">Robotics solutions</h1>
      <p className={`${notice} max-w-prose`} data-testid="preview-notice">
        This is a preview for the companies we have invited. It is not open to the public yet.
      </p>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Companies describe their solutions themselves. We look each company up in a register and check that the
        required parts are filled in and that the text is understandable. We do not test the products.
      </p>

      {/* The key: after a link changed the search, the fields have to show the new one. */}
      <form key={searchHref(form)} action="/solutions" method="get" role="search" aria-label="Solutions" className="mb-8" data-testid="search-form">
        <label htmlFor="q" className="mb-1 block font-medium">
          What problem do you want to solve?
        </label>
        <p id="q-hint" className="mb-1 text-sm text-ink-secondary">
          For example: warehouse inspection, or crop monitoring.
        </p>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input id="q" name="q" type="search" maxLength={QUERY_MAX} defaultValue={form.q} aria-describedby="q-hint" className={textInput} />
          <button type="submit" className={primaryButton}>
            Search
          </button>
        </div>
        {form.s.map((slug) => (
          <input key={slug} type="hidden" name="s" value={slug} />
        ))}
        <SearchFilters search={search} found={found} />
      </form>

      {!searching && problems.length > 0 ? (
        <section aria-labelledby="problems-title" className="mb-8" data-testid="problems">
          <h2 id="problems-title" className="mb-2 text-xl font-semibold">
            Start with a problem
          </h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {problems.map((c) => (
              <li key={c.code}>
                <Link href={searchHref(form, { problem: c.code })}>{c.name}</Link> ({c.listings})
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Results search={search} found={found} searching={searching} />
      {reports.length > 0 ? <MyReports reports={reports} /> : null}
    </div>
  );
}

const count = (n: number): string => (n === 1 ? "1 solution" : `${n} solutions`);

function Results({ search: { form, ignored, used }, found, searching }: { search: Search; found: Found; searching: boolean }) {
  const elsewhere = form.s.filter((slug) => !found.results.some((l) => l.slug === slug));
  return (
    <section aria-labelledby="results-title">
      <h2 id="results-title" className="mb-2 text-xl font-semibold" data-testid="result-count">
        {searching ? `${count(found.total)} found` : count(found.total)}
      </h2>
      {ignored.length > 0 ? (
        <div className={`${notice} max-w-prose`} data-testid="ignored-filters">
          <p>We did not use:</p>
          <ul className="list-disc pl-5">
            {ignored.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {used > 0 && found.unstated > 0 ? (
        <p className={`${notice} max-w-prose`} data-testid="unstated">
          {form.unstated
            ? `${count(found.unstated)} of these ${found.unstated === 1 ? "does" : "do"} not say whether your filters fit, or cannot be compared. Each is marked. `
            : `${count(found.unstated)} might also fit. ${found.unstated === 1 ? "It does" : "They do"} not say, or cannot be compared, for example because of another currency. `}
          <Link href={searchHref(form, { unstated: !form.unstated })}>{form.unstated ? "Leave them out" : "Show them as well"}</Link>
        </p>
      ) : null}
      {form.q && found.words === 0 ? (
        <p className={`${notice} max-w-prose`} data-testid="no-words">
          We could not use any of your words, so they left nothing out. Use words that describe the problem.
        </p>
      ) : null}
      {found.wordsLeftOut > 0 ? (
        <p className={`${notice} max-w-prose`}>Your search is long. We used {found.words} of its words.</p>
      ) : null}
      <p className="mb-4 max-w-prose text-sm text-ink-secondary">
        {found.words > 0
          ? "Solutions with all of your words come first, then those where the words are about the problem rather than in the description or name. "
          : "In alphabetical order. "}
        Nobody can pay for a place.{searching ? " " : ""}
        {searching ? <Link href={searchHref({ ...parseSearch({}).form, s: form.s })}>Clear the search</Link> : null}
      </p>
      {found.results.length === 0 ? (
        <p className="mb-6">
          {found.total > 0 ? <Link href={searchHref(form)}>There is nothing on this page. Go to the first one</Link> : searching ? "Nothing fits. Use fewer words or filters." : "None yet."}
        </p>
      ) : (
        <form key={searchHref(form, { page: form.page })} action="/solutions/compare" method="get" data-testid="compare-form">
          {elsewhere.map((slug) => (
            <input key={slug} type="hidden" name="s" value={slug} />
          ))}
          <ul className="grid gap-4 md:grid-cols-2" data-testid="listings">
            {found.results.map((l) => (
              <li key={l.slug} className={card}>
                <h3 className="break-words text-xl font-semibold">
                  <Link href={`/solutions/${l.slug}`}>{l.name}</Link>
                </h3>
                <p className="mb-2 text-sm text-ink-secondary">
                  {l.company}
                  {l.countryCode ? `, ${countryName(l.countryCode)}` : ""}
                </p>
                <p className="mb-2">{l.summary}</p>
                <ul className="mb-3 text-sm">
                  <li>{l.stage ? STAGE_LABELS[l.stage] : "Development stage not provided"}</li>
                  <li>For: {l.problems.join(", ") || "not provided"}</li>
                  <li>
                    Price: {priceText(l.commercial.offer) || "not provided"}
                    {l.commercial.offer ? ` (updated ${formatDay(l.commercial.offer.at)})` : ""}
                  </li>
                  {found.words > 1 ? (
                    <li>
                      Has {l.matched} of your {found.words} words
                    </li>
                  ) : null}
                  {l.unstated ? <li className="font-semibold">Does not say, or cannot be compared, for at least one filter</li> : null}
                </ul>
                <div className="flex items-center gap-3">
                  <input type="checkbox" id={`compare-${l.slug}`} name="s" value={l.slug} defaultChecked={form.s.includes(l.slug)} className="h-5 w-5 shrink-0" />
                  <label htmlFor={`compare-${l.slug}`}>
                    Compare<span className="sr-only"> {l.name}</span>
                  </label>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="submit" className={secondaryButton}>
              Compare the chosen ones
            </button>
            <p className="text-sm text-ink-secondary">
              Choose two or three.{elsewhere.length > 0 ? ` Already chosen, and not in this list: ${elsewhere.length}.` : ""}
            </p>
          </div>
        </form>
      )}
      {found.pages > 1 ? (
        <nav aria-label="Pages of results" className="my-6 flex flex-wrap items-center gap-4">
          {form.page > 1 ? <Link href={searchHref(form, { page: form.page - 1 })}>Previous page</Link> : null}
          <span>
            Page {form.page} of {found.pages}
          </span>
          {form.page < found.pages ? <Link href={searchHref(form, { page: form.page + 1 })}>Next page</Link> : null}
        </nav>
      ) : null}
    </section>
  );
}
