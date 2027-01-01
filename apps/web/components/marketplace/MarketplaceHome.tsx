import Link from "next/link";
import { brand } from "@platform/ui";
import { industriesWithListings } from "../../lib/marketplace/seo";
import { QUERY_MAX, type Choice, type Found } from "../../lib/marketplace/search";
import { card, primaryButton, textInput } from "../ui-classes";

/** The home page once the marketplace is open (ADR-029): what a buyer needs comes first. */
export function MarketplaceHome({ found }: { found: Found | null }) {
  const problems = (found?.choices ?? []).filter((c) => c.kind === "problem" && c.listings > 0);
  const industries = industriesWithListings(found?.choices ?? []);
  return (
    <div data-testid="marketplace-home">
      <p className="ds-eyebrow">{brand.productName} · Evidence, not certification</p>
      <h1 className="ds-title">Find a robot for the problem you have</h1>
      <p className="ds-lede">
        Companies describe their robotics solutions here. You compare them, see what has been checked and what has not, and write to
        the company.
      </p>
      <form action="/solutions" method="get" role="search" aria-label="Solutions" className="my-8">
        <label htmlFor="home-q" className="mb-1 block font-medium">
          What problem do you want to solve?
        </label>
        <p id="home-q-hint" className="mb-1 text-sm text-ink-secondary">
          For example: warehouse inspection, or crop monitoring.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input id="home-q" name="q" type="search" maxLength={QUERY_MAX} aria-describedby="home-q-hint" className={textInput} />
          <button type="submit" className={primaryButton}>
            Find a solution
          </button>
        </div>
      </form>
      <p className="mb-10">
        {found && found.total > 0 ? (
          <Link href="/solutions">{found.total === 1 ? "See the one solution listed" : `See all ${found.total} solutions`}</Link>
        ) : (
          <Link href="/solutions">See all solutions</Link>
        )}
      </p>

      <ChoiceList id="home-problems" title="Start with a problem" choices={problems} href={(c) => `/solutions?problem=${c.code}`} />
      <ChoiceList id="home-industries" title="Or with your industry" choices={industries} href={(c) => `/solutions/industries/${c.code}`} />

      <section aria-labelledby="home-trust" className="mb-10">
        <h2 id="home-trust" className="mb-4 text-2xl font-semibold">
          What you can rely on
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          <li className={card}>
            <h3 className="mb-2 text-lg font-semibold">You see who says it</h3>
            <p>Everything in a listing is stated by the company. We look the company up in a register. We do not test products.</p>
          </li>
          <li className={card}>
            <h3 className="mb-2 text-lg font-semibold">You see what is checked</h3>
            <p>
              For standards and cybersecurity, a label says whether we have read a document. <Link href="/trust">What the labels mean</Link>
            </p>
          </li>
          <li className={card}>
            <h3 className="mb-2 text-lg font-semibold">You see what is missing</h3>
            <p>What a company does not say is shown as not provided. Nobody can pay for a place or for a label.</p>
          </li>
        </ul>
      </section>

      <section aria-labelledby="home-list" className="mb-10 max-w-prose">
        <h2 id="home-list" className="mb-2 text-2xl font-semibold">
          Do you build robots?
        </h2>
        <p className="mb-4">Describe your solution once, in a form that buyers can compare.</p>
        <Link href="/solutions/for-developers" className={primaryButton}>
          List your solution
        </Link>
      </section>

      <section aria-labelledby="home-more" className="max-w-prose">
        <h2 id="home-more" className="mb-2 text-2xl font-semibold">
          What our editors publish
        </h2>
        <p>
          <Link href="/universe">Robot profiles</Link> quote a source for every claim, and the <Link href="/observatory">Observatory</Link>{" "}
          counts them. They are written by our editors, not by the makers, and are separate from the listings. {brand.productName} is for
          adults.
        </p>
      </section>
    </div>
  );
}

function ChoiceList({ id, title, choices, href }: { id: string; title: string; choices: Choice[]; href: (c: Choice) => string }) {
  if (choices.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mb-10">
      <h2 id={id} className="mb-2 text-2xl font-semibold">
        {title}
      </h2>
      <ul className="flex flex-wrap gap-x-6 gap-y-2">
        {choices.map((c) => (
          <li key={c.code}>
            <Link href={href(c)}>{c.name}</Link> ({c.listings})
          </li>
        ))}
      </ul>
    </section>
  );
}
