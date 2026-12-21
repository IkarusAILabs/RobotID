import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { RUBRIC_CRITERION_NAME, RUBRIC_CRITERION_TEMPLATES, RUBRIC_LEVEL_NAMES } from "@platform/content-schema";
import { card } from "../../components/ui-classes";
import { getSessionContext } from "../../lib/auth/session";
import { DECISION_TYPE_TEXT, parseCaseSummaries, type CaseSummary } from "../../lib/cases/studies";
import { pageMetadata } from "../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Scored case studies",
  description: "Branching decisions about robots at work and in public, with feedback on your reasons rather than your answer.",
  path: "/case-studies",
  siteName: brand.productName,
});

const CRITERIA = Object.entries(RUBRIC_CRITERION_NAME).filter(([code]) =>
  RUBRIC_CRITERION_TEMPLATES[code as keyof typeof RUBRIC_CRITERION_TEMPLATES].includes("standard"),
);

/** CSE-01 list of scored case studies. Dynamic: a signed-in reader sees which they have finished. */
export default async function CaseStudiesPage() {
  const session = await getSessionContext();
  let cases: CaseSummary[] = [];
  let failed = false;
  if (session.kind !== "not_configured") {
    const { data, error } = await session.supabase.rpc("case_studies");
    failed = Boolean(error);
    cases = parseCaseSummaries(data);
  }

  return (
    <div className="max-w-prose space-y-8">
      <header>
        <p className="mb-2 text-sm">
          <Link href="/ready">Readiness Academy</Link> › Scored case studies
        </p>
        <h1 className="mb-4 text-4xl font-semibold">Scored case studies</h1>
        <p className="mb-3 text-lg">
          You take a role, decide with incomplete information and see what follows. What you decide changes the story.
          The feedback is about the reasons you give, not which option you pick.
        </p>
        <p>
          Anyone can work through a case. Sign in first if you want your reasons scored. For shorter, unscored practice,
          see the <Link href="/ready/cases">readiness cases</Link>.
        </p>
      </header>

      <section aria-labelledby="cases-title" data-testid="case-studies-list">
        <h2 id="cases-title" className="mb-4 text-2xl font-semibold">
          Case studies
        </h2>
        {session.kind === "not_configured" ? (
          <p data-testid="service-not-configured">Case studies are not available on this copy of the site.</p>
        ) : failed ? (
          <p>We couldn&apos;t load the case studies just now. Please try again in a moment.</p>
        ) : cases.length === 0 ? (
          <p>No case studies are published yet. The first is being reviewed.</p>
        ) : (
          <ul className="space-y-3">
            {cases.map((c) => (
              <li key={c.slug} className={card}>
                <p className="text-sm text-ink-secondary">
                  {DECISION_TYPE_TEXT[c.decision_type]} · about {c.minutes} minutes{c.scored ? " · scored" : ""}
                </p>
                <h3 className="text-xl font-semibold">
                  <Link href={`/case-studies/${c.slug}`}>{c.title}</Link>
                </h3>
                <p>{c.summary}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="rubric-title">
        <h2 id="rubric-title" className="mb-3 text-2xl font-semibold">
          How reasons are scored
        </h2>
        <p className="mb-2">Each case looks at some or all of these:</p>
        <ul className="mb-3 list-disc space-y-1 pl-6">
          {CRITERIA.map(([code, name]) => (
            <li key={code}>{name}</li>
          ))}
        </ul>
        <p className="mb-3">
          Each is reported as {RUBRIC_LEVEL_NAMES.join(", ")}. We do not show which reasons counted, because cases are
          reused. Results are private to you.
        </p>
        <p className="text-sm text-ink-secondary">
          The scoring is provisional until it has been calibrated. A scored case counts towards the ranks that ask for
          one; it does not raise a skill level. <Link href="/academy">How levels and ranks work</Link>.
        </p>
      </section>
    </div>
  );
}
