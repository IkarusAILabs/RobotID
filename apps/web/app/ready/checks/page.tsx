import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { COMPETENCY_VALUES } from "@platform/content-schema";
import { getSessionContext } from "../../../lib/auth/session";
import { RANK_DISCLAIMER } from "../../../lib/journey/ranks";
import { competencyName, levelLabel, parseChecks, stateSentence, type AssessedCheck } from "../../../lib/learning/checks";
import { pageMetadata } from "../../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Assessed checks",
  description: "Short checks that show what you can do, confirmed by a re-check a week later. Private to you.",
  path: "/ready/checks",
  siteName: brand.productName,
});

/**
 * Assessed checks (ACA-03, ACA-05). Dynamic: a signed-in reader sees where they stand with each
 * check. Questions are drawn on the server from banks that are not in the site's code.
 */
export default async function ChecksPage() {
  const session = await getSessionContext();
  let checks: AssessedCheck[] = [];
  let failed = false;
  if (session.kind !== "not_configured") {
    const { data, error } = await session.supabase.rpc("assessed_checks");
    failed = Boolean(error);
    checks = parseChecks(data);
  }

  return (
    <div className="space-y-10">
      <header className="max-w-prose">
        <p className="mb-2 text-sm">
          <Link href="/ready">Readiness Academy</Link> › Assessed checks
        </p>
        <h1 className="mb-4 text-4xl font-semibold">Assessed checks</h1>
        <p className="mb-3 text-lg">
          Lesson questions help you practise. Assessed checks show what you can do: a few questions you have not seen
          before, on one skill at one level.
        </p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Pass a check, then pass a re-check at least 7 days later, on different questions. Only then is the level confirmed.</li>
          <li>Failing never takes anything away. There is a limit on attempts each day.</li>
          <li>We do not show the right answers afterwards, because the questions are used again.</li>
          <li>Your results are private. There are no leaderboards and no public profiles.</li>
        </ul>
        <p className="mt-3 text-sm text-ink-secondary">
          {RANK_DISCLAIMER} The pass marks are provisional until they are calibrated.{" "}
          <Link href="/academy" className="font-semibold">
            How levels, ranks and badges work
          </Link>
          .
        </p>
      </header>

      <section aria-labelledby="checks-title" data-testid="checks-list">
        <h2 id="checks-title" className="mb-4 text-2xl font-semibold">
          Checks by skill
        </h2>
        {session.kind === "not_configured" ? (
          <p>Checks are not available on this copy of the site.</p>
        ) : failed ? (
          <p>The checks could not be loaded just now. Please try again later.</p>
        ) : checks.length === 0 ? (
          <p>No assessed checks are published yet. Practise with the lesson questions in the meantime.</p>
        ) : (
          <div className="grid gap-6">
            {COMPETENCY_VALUES.filter((c) => checks.some((k) => k.competency === c)).map((c) => (
              <section key={c} aria-labelledby={`skill-${c}`}>
                <h3 id={`skill-${c}`} className="mb-2 text-xl font-semibold">
                  {competencyName(c)}
                </h3>
                <ul className="grid gap-3">
                  {checks
                    .filter((k) => k.competency === c)
                    .map((k) => (
                      <li key={k.slug} className="rounded-lg border border-subtle bg-surface p-4">
                        <p className="text-sm text-ink-secondary">
                          Level {k.level_no}: {levelLabel(k.level_no)} · {k.question_count} questions
                        </p>
                        <Link href={`/ready/checks/${k.slug}`} className="text-lg font-semibold">
                          {k.title}
                        </Link>
                        <p className="text-ink-secondary">{stateSentence(k.state)}</p>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        )}
        {session.kind === "signed_out" ? (
          <p className="mt-4">
            <Link href="/auth/sign-in?next=%2Fready%2Fchecks">Sign in</Link> to take checks and keep your results.
          </p>
        ) : null}
      </section>
    </div>
  );
}
