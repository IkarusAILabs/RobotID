import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { HOME_SAFETY_PATH, HOME_SAFETY_QUESTION, HOME_SAFETY_SHORT_ANSWER, homeSafetyDisclaimer } from "../../../lib/readiness/home-question";
import {
  MARKS,
  SAFETY_CHECKS,
  STANDARDS,
  type MarkOrStandard,
} from "../../../lib/readiness/home-safety";
import { pageMetadata } from "../../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Is this robot safe for my home?",
  description: `${HOME_SAFETY_QUESTION} Five things to check, what safety marks and standards mean, and where to look for recalls.`,
  path: HOME_SAFETY_PATH,
  siteName: brand.productName,
  type: "article",
});

function Entries({ items }: { items: readonly MarkOrStandard[] }) {
  return (
    <dl className="grid gap-4">
      {items.map((m) => (
        <div key={m.name} className="rounded-lg border border-subtle bg-surface p-4">
          <dt className="text-lg font-semibold">{m.name}</dt>
          <dd className="m-0">
            <p className="mb-1">{m.about}</p>
            <p className="text-sm">
              <a href={m.source.href} rel="noopener noreferrer">
                {m.source.label}
              </a>
            </p>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The home-safety question, answered with what to ask and what the marks and standards mean. */
export default function HomeRobotSafetyPage() {
  return (
    <article aria-labelledby="home-safety-title" className="space-y-12">
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="crumbs">
            <Link href="/ready">Readiness Academy</Link> / Home robot safety
          </p>
          <p className="ds-eyebrow ds-eyebrow--amber">Before you bring a robot home</p>
          <h1 id="home-safety-title" className="ds-title">
            {HOME_SAFETY_QUESTION}
          </h1>
          <p className="ds-lede">{HOME_SAFETY_SHORT_ANSWER}</p>
        </div>
      </header>

      <p className="max-w-prose rounded-lg border border-subtle bg-sunken p-4" data-testid="safety-disclaimer">
        {homeSafetyDisclaimer(brand.productName)}
      </p>

      <section aria-labelledby="checks-title">
        <h2 id="checks-title" className="ds-title text-2xl">
          Five things to check first
        </h2>
        <ol className="grid gap-4 md:grid-cols-2" data-testid="safety-checks">
          {SAFETY_CHECKS.map((c, i) => (
            <li key={c.title} className="ds-card">
              <span className="ds-step text-amber" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="ds-card__title">{c.title}</h3>
              <p className="ds-card__body">{c.why}</p>
              <p className="mt-2">
                <strong>Ask the maker or seller:</strong> {c.ask}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-4 max-w-prose">
          A clear answer in writing is worth keeping. If you do not get one, you do not have to conclude that the robot is
          unsafe, but you do know what is still unanswered before you decide.
        </p>
      </section>

      <section id="marks" aria-labelledby="marks-title" className="max-w-prose">
        <h2 id="marks-title" className="ds-title text-2xl">
          What the marks mean
        </h2>
        <Entries items={MARKS} />
      </section>

      <section id="standards" aria-labelledby="standards-title" className="max-w-prose">
        <h2 id="standards-title" className="ds-title text-2xl">
          Standards you may see named
        </h2>
        <p className="mb-4">
          A standard covers certain risks, in certain places, for certain kinds of robot. Meeting one does not cover
          everything, and a robot without a named standard may have been checked in another way.
        </p>
        <Entries items={STANDARDS} />
      </section>

      <section aria-labelledby="record-title" className="max-w-prose" data-testid="safety-record">
        <h2 id="record-title" className="ds-title text-2xl">
          How we show this on robot pages
        </h2>
        <p className="mb-3">
          Every robot page has a Safety standards section. It quotes what public documents say, with the source and the date
          we read it, and it says who made the statement:
        </p>
        <ul className="mb-3 list-disc space-y-1 pl-6">
          <li>
            <strong>Stated by the maker:</strong> the maker says so in its own documents.
          </li>
          <li>
            <strong>Confirmed independently:</strong> a source independent of the maker, such as a certification body,
            says so.
          </li>
          <li>
            <strong>Nothing recorded yet:</strong> we have not found or reviewed a public document. This is a gap in our
            record, not a finding about the robot.
          </li>
        </ul>
        <p className="mb-3">
          We do not test robots, rate them or rank them by safety. Makers are welcome to{" "}
          <Link href="/corrections/report">send us the address of a public certificate or declaration</Link>, and our editors
          check it like any other source.
        </p>
        <p>
          <Link href="/universe/category/domestic">See domestic and service robots</Link>
        </p>
      </section>

      <section aria-labelledby="after-title" className="max-w-prose">
        <h2 id="after-title" className="ds-title text-2xl">
          Once it is in your home
        </h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>Read the safety pages of the manual, and try the stop control before you rely on the robot.</li>
          <li>Register the product with the maker, so that you can be told about a safety notice.</li>
          <li>
            Turn on automatic updates and replace any default password. The{" "}
            <a href="https://www.ncsc.gov.uk/guidance/smart-devices-in-the-home" rel="noopener noreferrer">
              National Cyber Security Centre explains how
            </a>
            .
          </li>
          <li>If it behaves in a way that worries you, stop using it and contact the seller or the maker.</li>
          <li>
            In the UK, you can{" "}
            <a href="https://www.gov.uk/product-safety-alerts-reports-recalls" rel="noopener noreferrer">
              search official product recalls and safety alerts
            </a>
            , and Citizens Advice explains{" "}
            <a
              href="https://www.citizensadvice.org.uk/consumer/get-more-help/report-to-trading-standards/"
              rel="noopener noreferrer"
            >
              how to report a problem to Trading Standards
            </a>{" "}
            in England, with links for the other UK nations. Elsewhere, ask your national product safety authority.
          </li>
          <li>
            In the UK, makers of many connected products must publish the shortest time for which they will provide security
            updates, and must not use easily guessed default passwords. Some products are not covered.{" "}
            <a href="https://www.gov.uk/guidance/regulations-consumer-connectable-product-security" rel="noopener noreferrer">
              GOV.UK explains the rules
            </a>
            .
          </li>
        </ul>
      </section>

      <footer className="max-w-prose border-t border-subtle pt-4 text-sm text-ink-secondary">
        <p>
          General information, not legal advice or a safety assessment of any product. Written on 31 December 2026, and
          not yet checked by a product-safety specialist.
          Marks, standards and rules change, so follow the links for the current position.
        </p>
      </footer>
    </article>
  );
}
