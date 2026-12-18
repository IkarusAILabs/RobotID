import type { Metadata } from "next";
import Link from "next/link";
import {
  SPECIAL_ACHIEVEMENT_INFO,
  SPECIAL_ACHIEVEMENT_SUBTITLE,
  SPECIAL_ACHIEVEMENT_VALUES,
  rankDisplayName,
  type Rank,
} from "@platform/content-schema";
import { brand } from "@platform/ui";
import { AchievementMedallion } from "../../components/academy/AchievementMedallion";
import { BadgeMedallion } from "../../components/academy/BadgeMedallion";
import { getSessionContext } from "../../lib/auth/session";
import { AWARDS_PROVISIONAL, RANK_CRITERIA, RANK_DISCLAIMER } from "../../lib/journey/ranks";
import {
  achievementByCode,
  badgeStage,
  badgeStateSentence,
  parseAchievements,
  parseCatalogue,
  type Achievements,
  type Catalogue,
} from "../../lib/learning/academy";
import { pageMetadata } from "../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "The Academy framework",
  description:
    "How the Academy recognises learning: five competencies, four levels, five ranks and eight core badges, aligned with established practice but certified by no one.",
  path: "/academy",
  siteName: brand.productName,
});

/**
 * ACA-12: the competency framework page. Five dimensions, the four levels, the ranks and the eight
 * core badges, then the DREAMS & NIGHTMARES achievements in their own section. A signed-in reader
 * sees which badges they hold and what the next unmet criterion is; nothing is awarded here
 * (ADR-010). The catalogue is public, so visitors see the same framework.
 */
export default async function AcademyPage() {
  const session = await getSessionContext();
  let catalogue: Catalogue | null = null;
  let achievements: Achievements | null = null;
  let awardsFailed = false;
  let catalogueFailed = false;

  if (session.kind !== "not_configured") {
    const [cat, mine] = await Promise.all([
      session.supabase.rpc("academy_catalogue"),
      session.kind === "signed_in" ? session.supabase.rpc("my_achievements") : Promise.resolve({ data: null, error: null }),
    ]);
    catalogueFailed = Boolean(cat.error);
    catalogue = cat.error ? null : parseCatalogue(cat.data);
    if (session.kind === "signed_in") {
      awardsFailed = Boolean(mine.error);
      achievements = mine.error ? null : parseAchievements(mine.data);
    }
  }

  const held = achievementByCode(achievements);

  return (
    <div className="space-y-14">
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="ds-eyebrow ds-eyebrow--amber">Recognising learning</p>
          <h1 className="ds-title">The Academy framework</h1>
          <p className="ds-lede">
            The Academy recognises what you can show, never how long you spend. Five competencies, four levels, five ranks
            and eight core badges. The framework is aligned with established practice; no awarding body certifies it.
          </p>
          <p className="mt-4 flex flex-wrap gap-3">
            <Link href="/ready/checks" className="ds-btn ds-btn--amber">
              Take an assessed check
            </Link>
            <Link href="/journey" className="ds-btn ds-btn--ghost">
              See your record
            </Link>
          </p>
        </div>
      </header>

      {session.kind === "not_configured" ? (
        <p data-testid="service-not-configured">The Academy framework is not available on this copy of the site.</p>
      ) : catalogueFailed || catalogue === null ? (
        <p>The framework could not be loaded just now. Please try again later.</p>
      ) : (
        <>
          <section aria-labelledby="competencies-title" data-testid="academy-framework">
            <h2 id="competencies-title" className="ds-title text-2xl">
              Five competencies
            </h2>
            <p className="mb-4 max-w-prose text-ink-secondary">
              Each competency has four levels: <strong>Recognise</strong> (know the idea), <strong>Apply</strong> (use it
              on a new case), <strong>Decide</strong> (weigh trade-offs and commit) and <strong>Contribute</strong> (add
              reviewed work of your own). Assessed checks show one competency at one level.
            </p>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {catalogue.competencies.map((c) => (
                <li key={c.code} className="ds-card">
                  <p className="ds-card__meta">
                    {c.short_code} · {c.weight_percent}%
                  </p>
                  <h3 className="text-lg font-semibold">{c.name}</h3>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="ranks-title">
            <h2 id="ranks-title" className="ds-title text-2xl">
              Five ranks
            </h2>
            <p className="max-w-prose font-semibold">{RANK_DISCLAIMER}</p>
            <p className="max-w-prose text-sm text-ink-secondary" data-testid="awards-provisional">{AWARDS_PROVISIONAL}</p>
            <p className="mt-2 max-w-prose text-ink-secondary">
              A rank is a milestone, not a certificate. It is awarded server-side from confirmed levels and never taken
              away.
            </p>
            <ol className="mt-4 grid gap-3 md:grid-cols-5">
              {catalogue.ranks.map((r) => (
                <li key={r.code} className="ds-card">
                  <h3 className="text-base font-semibold">{rankDisplayName(r.code as Rank)}</h3>
                  <p className="text-sm text-ink-secondary">{RANK_CRITERIA[r.code as Rank]}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="badges-title" data-testid="academy-badges">
            <h2 id="badges-title" className="ds-title text-2xl">
              Eight core badges
            </h2>
            <p className="mb-4 max-w-prose text-ink-secondary">
              A badge names the competencies it rests on and the level each needs. It is awarded only when every one of
              those levels is confirmed by a re-check. A badge may unlock a learning lens; neither changes your rank.
            </p>
            <p className="mb-4 max-w-prose text-sm text-ink-secondary">{AWARDS_PROVISIONAL}</p>
            {session.kind === "signed_out" ? (
              <p className="mb-4">
                <Link href="/auth/sign-in?next=%2Facademy">Sign in</Link> to see which badges you hold.
              </p>
            ) : null}
            {awardsFailed ? (
              <p className="mb-4 font-semibold">Your badges could not be loaded just now. The catalogue is below.</p>
            ) : null}
            <ul className="grid gap-4 md:grid-cols-2">
              {catalogue.badges.map((badge) => {
                const mine = held.get(badge.code);
                return (
                  <li key={badge.code} className="ds-card flex gap-4" data-testid={`academy-badge-${badge.code}`}>
                    <BadgeMedallion
                      code={badge.code}
                      name={badge.name}
                      levelNo={badge.level_no}
                      earned={Boolean(mine?.met)}
                    />
                    <div>
                      <h3 className="text-lg font-semibold">
                        {badge.name} · {badgeStage(badge.level_no)}
                      </h3>
                      <p className="text-sm text-ink-secondary">{badge.criteria_narrative}</p>
                      <p className="mt-1 text-sm">
                        {badge.lens ? `Unlocks: ${badge.lens.name}` : "No lens unlock."}
                      </p>
                      {mine ? <p className="mt-1 text-sm">{badgeStateSentence(mine)}</p> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="achievements-title" data-testid="academy-achievements">
            <h2 id="achievements-title" className="ds-title text-2xl">
              DREAMS &amp; NIGHTMARES achievements
            </h2>
            <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-dusk">{SPECIAL_ACHIEVEMENT_SUBTITLE}</p>
            <p className="mb-4 max-w-prose text-ink-secondary">
              A separate category, awarded only for demonstrated reasoning in the DREAMS &amp; NIGHTMARES challenges. They
              unlock no lens and have no effect on rank. The challenge engine is not live yet and their criteria are
              still being calibrated, so none is awarded today. Reading the Nightmares section earns nothing.
            </p>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {SPECIAL_ACHIEVEMENT_VALUES.map((code) => (
                <li key={code} className="ds-card flex items-center gap-4">
                  <AchievementMedallion name={SPECIAL_ACHIEVEMENT_INFO[code].name} />
                  <div>
                    <h3 className="font-semibold">{SPECIAL_ACHIEVEMENT_INFO[code].name}</h3>
                    <p className="text-sm text-ink-secondary">{SPECIAL_ACHIEVEMENT_SUBTITLE}</p>
                    <p className="text-sm text-ink-secondary">Not awarded yet.</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="awards-title" className="max-w-prose">
            <h2 id="awards-title" className="ds-title text-2xl">
              How awards work
            </h2>
            <ul className="list-disc space-y-2 pl-6">
              <li>
                A level is confirmed only when you pass an assessed check and then its re-check at least seven days later,
                on questions you have not seen. The re-check is what makes it last.
              </li>
              <li>
                Scores and awards are computed on our servers from your stored answers. The browser never decides what
                you have earned, and there are no points, streaks or leaderboards.
              </li>
              <li>
                Nothing is taken away for a later failure. Levels and badges are never downgraded or revoked, and they
                are private to you.
              </li>
              <li>
                This is not a professional qualification. The framework is aligned with established competency practice,
                not certified by an awarding body.
              </li>
            </ul>
            <p className="mt-4">
              <Link href="/ready/checks" className="font-semibold">
                See the assessed checks
              </Link>{" "}
              or <Link href="/journey">open your record</Link>.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
