import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssessedCheckRunner } from "../../../../components/ready/AssessedCheckRunner";
import { getSessionContext } from "../../../../lib/auth/session";
import { SLUG, competencyName, levelLabel, parseChecks, stateSentence } from "../../../../lib/learning/checks";

export const metadata: Metadata = { title: "Assessed check", robots: { index: false } };

/** One assessed check. Dynamic: the reader's state and attempts come from the server. */
export default async function CheckPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  const session = await getSessionContext();
  if (session.kind === "not_configured") {
    return (
      <div className="max-w-prose">
        <h1 className="mb-4 text-3xl font-semibold">Assessed check</h1>
        <p data-testid="service-not-configured">Checks are not available on this copy of the site.</p>
      </div>
    );
  }
  const { data } = await session.supabase.rpc("assessed_checks");
  const check = parseChecks(data).find((c) => c.slug === slug);
  if (!check) notFound();
  const here = `/ready/checks/${check.slug}`;
  const open =
    session.kind === "signed_out" ||
    check.state === null ||
    check.state.status === "available" ||
    check.state.status === "recheck_due";

  return (
    <article aria-labelledby="check-title" className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/ready">Readiness Academy</Link> › <Link href="/ready/checks">Assessed checks</Link>
      </p>
      <p className="text-sm text-ink-secondary">
        {competencyName(check.competency)} · Level {check.level_no}: {levelLabel(check.level_no)} · {check.question_count}{" "}
        questions
      </p>
      <h1 id="check-title" className="mb-4 text-4xl font-semibold">
        {check.title}
      </h1>
      {check.description ? <p className="mb-4 text-lg">{check.description}</p> : null}
      <p className="mb-6" data-testid="check-state">
        {stateSentence(check.state)}
      </p>
      <p className="mb-6 text-sm text-ink-secondary">
        Answer from what you know: you may take {check.attempt_limit} attempts in {check.attempt_period_hours} hours, and
        every start counts. We show how many you got right, not the answers.
      </p>
      {open ? <AssessedCheckRunner slug={check.slug} here={here} /> : null}
    </article>
  );
}
