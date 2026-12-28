import type { Metadata } from "next";
import Link from "next/link";
import { SPECIAL_ACHIEVEMENT_SUBTITLE } from "@platform/content-schema";
import { brand } from "@platform/ui";
import { getSessionContext } from "../../lib/auth/session";
import { AWARDS_PROVISIONAL, COMPETENCIES, RANK_DISCLAIMER, RANKS } from "../../lib/journey/ranks";
import { badgeStage, evidenceSentence, formatDay, parseAchievements, type Achievements } from "../../lib/learning/academy";
import { formatWhen, levelLabel, parseProgress, type Progress } from "../../lib/learning/checks";
import { lessonPath, parsePracticeRecord, practiceQuizSlug, type PracticeRecordEntry } from "../../lib/learning/practice";
import { PATHWAYS } from "../../lib/readiness/pathways";
import { WORK_PATH } from "../../lib/readiness/work-path";
import { pageMetadata } from "../../lib/seo/site";
import { BadgeMedallion } from "../../components/academy/BadgeMedallion";

export const metadata: Metadata = pageMetadata({
  title: "My Journey",
  description:
    "Your map of the readiness pathways, the missions in each, the learning milestones and what to do next.",
  path: "/journey",
  siteName: brand.productName,
});

/**
 * My Journey (immersive_redesign.md §3). A map, not a scoreboard: pathways, missions and the
 * milestone criteria. A signed-in reader also sees their private practice record: the lesson
 * checks they chose to save, scored on the server (ADR-010). Practice never counts towards
 * milestones (CPF rule 3). Dynamic, because it reads the session.
 */
export default async function JourneyPage() {
  const first = PATHWAYS[0]?.missions[0];
  const session = await getSessionContext();
  let record: PracticeRecordEntry[] | null = null;
  let recordFailed = false;
  let progress: Progress | null = null;
  let achievements: Achievements | null = null;
  let awardsFailed = false;
  if (session.kind === "signed_in") {
    const [practice, mine, awards] = await Promise.all([
      session.supabase.rpc("my_practice_record"),
      session.supabase.rpc("my_progress"),
      session.supabase.rpc("my_achievements"),
    ]);
    recordFailed = Boolean(practice.error);
    record = practice.error ? [] : parsePracticeRecord(practice.data);
    progress = mine.error ? null : parseProgress(mine.data);
    achievements = awards.error ? null : parseAchievements(awards.data);
    awardsFailed = achievements === null;
  }
  const currentRank = progress?.ranks.at(-1) ?? null;
  return (
    <div className="space-y-14">
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="ds-eyebrow ds-eyebrow--amber">Your map</p>
          <h1 className="ds-title">My Journey</h1>
          <p className="ds-lede">
            Where you can go, what each mission builds, and what comes next. Readiness grows from
            what you can show, not from how long you spend.
          </p>
        </div>
      </header>

      <section
        aria-labelledby="status-title"
        className="featured-empty"
        data-testid="journey-status"
      >
        <h2 id="status-title" className="mb-2 text-xl font-semibold">
          Your progress record
        </h2>
        {record === null ? (
          <p className="max-w-prose text-ink-secondary">
            Nothing about what you read is recorded. Signed-in readers can choose to save their answers to the lesson
            checks, and see them here, privately.{" "}
            {session.kind === "signed_out" ? (
              <>
                <Link href="/auth/sign-in?next=%2Fjourney">Sign in</Link> to see yours.{" "}
              </>
            ) : null}
            Practice tells you straight away how you did and never counts towards milestones.
          </p>
        ) : (
          <>
            {progress ? <LevelsRecord progress={progress} /> : null}
            {achievements ? <EarnedBadges achievements={achievements} /> : null}
            {awardsFailed ? (
              <p className="mb-6 max-w-prose font-semibold">
                Your badges could not be loaded just now. Please try again later.
              </p>
            ) : null}
            <PracticeRecord record={record} failed={recordFailed} />
          </>
        )}
        {first ? (
          <p className="mt-4 flex flex-wrap gap-3">
            <Link href={first.href} className="ds-btn ds-btn--amber">
              Start with {first.title}
            </Link>
            <Link href="/profile" className="ds-btn ds-btn--ghost">
              Account and privacy settings
            </Link>
          </p>
        ) : null}
      </section>

      <section aria-labelledby="map-title">
        <h2 id="map-title" className="ds-title text-2xl">
          Pathways and missions
        </h2>
        <ol className="journey-map">
          {PATHWAYS.map((p) => (
            <li key={p.letter} className="journey-map__path">
              <div className="journey-map__marker" aria-hidden="true">
                {p.letter}
              </div>
              <div>
                <p className="ds-card__meta">{p.areaName}</p>
                <h3 className="text-xl font-semibold">
                  <Link href={`/ready#${p.area}`}>
                    Path {p.letter}: {p.title}
                  </Link>
                </h3>
                <p className="mb-3 text-ink-secondary">{p.question}</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {p.missions.map((m) => (
                    <li key={m.href + m.title} className="journey-map__mission">
                      <p className="ds-card__meta">{m.kind}</p>
                      <Link href={m.href} className="font-semibold">
                        {m.title}
                      </Link>
                      <p className="text-sm text-ink-secondary">{m.outcome}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="milestones-title">
        <h2 id="milestones-title" className="ds-title text-2xl">
          Learning milestones
        </h2>
        <p className="max-w-prose font-semibold">{RANK_DISCLAIMER}</p>
        <p className="max-w-prose text-sm text-ink-secondary" data-testid="awards-provisional">{AWARDS_PROVISIONAL}</p>
        <ol className="mt-4 grid gap-3">
          {RANKS.map((r) => (
            <li
              key={r.rank}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-subtle pb-3"
            >
              <span className="min-w-56 font-semibold">{r.name}</span>
              <span className="text-ink-secondary">{r.criteria}</span>
              {progress?.ranks.some((x) => x.code === r.rank) ? (
                <span className="font-semibold" data-testid={`rank-reached-${r.rank}`}>
                  Reached{currentRank?.code === r.rank ? " (your current level)" : ""}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-ink-secondary">
          Competencies: {COMPETENCIES.map((c) => c.name).join(" · ")}. No leaderboards, no streaks,
          no public profiles.
        </p>
      </section>

      <section aria-labelledby="next-title" className="grid gap-4 md:grid-cols-3">
        <h2 id="next-title" className="ds-sr-only">
          Where to go next
        </h2>
        <article className="ds-card">
          <h3 className="ds-card__title">
            <Link className="ds-card__link" href="/universe">
              Know the machines
            </Link>
          </h3>
          <p className="ds-card__body">Browse robot categories and reviewed profiles.</p>
        </article>
        <article className="ds-card">
          <h3 className="ds-card__title">
            <Link className="ds-card__link" href="/explore">
              See inside a robot
            </Link>
          </h3>
          <p className="ds-card__body">Open the parts of illustrative robots in 3D, from a humanoid to a delivery robot.</p>
        </article>
        <article className="ds-card ds-card--amber">
          <h3 className="ds-card__title">
            <Link className="ds-card__link" href="/ready/cases">
              Make a decision
            </Link>
          </h3>
          <p className="ds-card__body">Work through a realistic case and read the debrief.</p>
        </article>
      </section>
    </div>
  );
}

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

/** The reader's confirmed levels, pending re-checks and current milestone. Private. */
function LevelsRecord({ progress }: { progress: Progress }) {
  const rank = progress.ranks.at(-1);
  return (
    <div className="mb-6" data-testid="journey-levels">
      <h3 className="mb-1 font-semibold">
        Your milestone: {rank ? `Level ${rank.level_no} · ${rank.name}` : "not reached yet"}
      </h3>
      <p className="mb-3 max-w-prose text-ink-secondary">
        Levels count only when an <Link href="/ready/checks">assessed check</Link> has been passed and confirmed by a
        re-check a week later.
      </p>
      <ul className="grid gap-2">
        {progress.competencies.map((c) => (
          <li key={c.code} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-subtle pb-2">
            <span className="min-w-64 font-medium">{c.name}</span>
            <span className="text-ink-secondary" data-testid={`level-${c.code}`}>
              {c.confirmed_level_no > 0 ? `Confirmed: ${levelLabel(c.confirmed_level_no)}` : "No confirmed level yet"}
              {c.pending.map((p) => ` · ${levelLabel(p.level_no)} passed, re-check from ${formatWhen(p.recheck_due_at)}`)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The reader's badges, each with the evidence behind it, and Dreams & Nightmares achievements in a
 * row of their own (PRF-02, DL82). Earned only from confirmed levels, never revoked. Private.
 */
function EarnedBadges({ achievements }: { achievements: Achievements }) {
  const earned = achievements.badges.filter((b) => b.met);
  return (
    <div className="mb-6" data-testid="journey-badges">
      <h3 className="mb-1 font-semibold">Your badges</h3>
      <p className="mb-3 max-w-prose text-ink-secondary">
        Each badge is earned when every competency it names is confirmed by a re-check.{" "}
        <Link href="/academy">How levels, ranks and badges work</Link>.
      </p>
      {earned.length === 0 ? (
        <p className="text-ink-secondary">
          No badges yet. Badges recognise demonstrated reasoning; start with an{" "}
          <Link href="/ready/checks">assessed check</Link>.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {earned.map((b) => (
            <li key={b.code} className="ds-card flex items-start gap-3" data-testid={`journey-badge-${b.code}`}>
              <BadgeMedallion code={b.code} name={b.name} levelNo={b.level_no} earned />
              <div>
                <p className="font-semibold">
                  {b.name} · {badgeStage(b.level_no)}
                </p>
                <p className="text-sm text-ink-secondary">
                  {b.earned_at ? `Earned ${formatDay(b.earned_at)}. ` : ""}
                  {b.lens ? `Unlocks: ${b.lens.name}` : "No lens unlock."}
                </p>
                {b.evidence.length > 0 ? (
                  <>
                    <p className="mt-2 text-sm font-semibold">Why you have it</p>
                    <ul className="list-disc space-y-1 pl-5 text-sm">
                      {b.evidence.map((e, i) => (
                        <li key={i}>
                          {evidenceSentence(e)}
                          {e.check_title ? (
                            <>
                              {" "}
                              Check:{" "}
                              {e.check_slug ? (
                                <Link href={`/ready/checks/${e.check_slug}`}>{e.check_title}</Link>
                              ) : (
                                `${e.check_title} (withdrawn)`
                              )}
                            </>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6" data-testid="journey-special-achievements">
        <h3 className="mb-1 font-semibold">{SPECIAL_ACHIEVEMENT_SUBTITLE}s</h3>
        <p className="max-w-prose text-ink-secondary">
          None can be earned yet, because the challenges they come from are not built. They are kept apart from badges
          and never count towards a milestone. <Link href="/academy#achievements-title">See what is planned</Link>.
        </p>
      </div>
    </div>
  );
}

/** The reader's own saved lesson checks, latest result each, in path order. Private. */
function PracticeRecord({ record, failed }: { record: PracticeRecordEntry[]; failed: boolean }) {
  const bySlug = new Map(record.map((r) => [r.quiz_slug, r]));
  const practised = WORK_PATH.filter((l) => bySlug.has(practiceQuizSlug(l.slug))).length;
  return (
    <div data-testid="journey-practice">
      {failed ? (
        <p className="mb-3 max-w-prose font-semibold">Your record could not be loaded just now. Please try again later.</p>
      ) : (
        <p className="mb-3 max-w-prose text-ink-secondary">
          Only you can see this. It lists the lesson checks you chose to save, with your latest result. Practice never
          counts towards milestones.
        </p>
      )}
      <h3 className="mb-2 font-semibold">
        Work and career learning path: {practised} of {WORK_PATH.length} lesson checks saved
      </h3>
      <ul className="grid gap-2">
        {WORK_PATH.map((lesson) => {
          const entry = bySlug.get(practiceQuizSlug(lesson.slug));
          const when = entry ? new Date(entry.last_practised_at) : null;
          return (
            <li key={lesson.slug} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-subtle pb-2">
              <Link href={lessonPath(lesson.slug)} className="min-w-64 font-medium">
                {lesson.title}
              </Link>
              <span className="text-ink-secondary">
                {entry && when && !Number.isNaN(when.getTime())
                  ? `${entry.correct} of ${entry.total} right, saved ${DATE.format(when)}`
                  : "Not saved yet"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
