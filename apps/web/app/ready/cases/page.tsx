import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { AREA_TEXT, READINESS_CASES } from "../../../lib/readiness/cases";
import { pageMetadata } from "../../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Readiness cases",
  description: "Short, realistic scenarios about robots at work and in the news. Make three decisions, get feedback and a debrief.",
  path: "/ready/cases",
  siteName: brand.productName,
});

/** RDY-07 readiness cases: list. Static. */
export default function CasesPage() {
  return (
    <div className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/ready">Be ready</Link>
      </p>
      <h1 className="mb-3 text-4xl font-semibold">Readiness cases</h1>
      <p className="mb-3 text-lg">
        Short, realistic scenarios. You make three decisions, see feedback on each and get a debrief. The people and
        places are made up; the questions are real. Nothing is stored or scored.
      </p>
      <p className="mb-6">
        For longer decisions with feedback on your reasons, try the{" "}
        <Link href="/case-studies">scored case studies</Link>.
      </p>
      <ul className="space-y-3" data-testid="case-list">
        {READINESS_CASES.map((c) => (
          <li key={c.slug} className="rounded-lg border border-subtle bg-surface p-4">
            <p className="text-sm text-ink-secondary">
              {AREA_TEXT[c.area]} · about {c.minutes} minutes
            </p>
            <h2 className="text-xl font-semibold">
              <Link href={`/ready/cases/${c.slug}`}>{c.title}</Link>
            </h2>
            <p>{c.summary}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-ink-secondary">
        Cases for home and personal safety, and for conflict and security, are in{" "}
        <Link href="/ready/members">early access for signed-in readers</Link> while their reviews are finished.
      </p>
    </div>
  );
}
