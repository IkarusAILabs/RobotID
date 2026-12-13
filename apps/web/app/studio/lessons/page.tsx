import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { card, notice } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { lessonPath, parseStudioQuizzes, practiceQuizSlug, practiceQuizSource, practiceSourceHash } from "../../../lib/learning/practice";
import { WORK_PATH } from "../../../lib/readiness/work-path";
import { publishLessonChecks } from "./actions";

export const metadata: Metadata = { title: "Lesson checks · Studio", robots: { index: false, follow: false } };

/**
 * Lesson checks (Phase 4, increment 1). Shows whether each lesson's questions on the site match the
 * version published to the database, and lets a senior editor publish them. Readers can save their
 * answers only when the two match.
 */
export default async function LessonChecksPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const ctx = await requireStudio("/studio/lessons");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Lesson checks" />;
  const { done } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_practice_quizzes");
  const published = new Map(parseStudioQuizzes(data).map((q) => [q.slug, q]));
  const canPublish = ctx.role === "senior_editor" || ctx.admin;

  const rows = WORK_PATH.map((lesson) => {
    const slug = practiceQuizSlug(lesson.slug);
    const current = practiceSourceHash(practiceQuizSource(lesson));
    const db = published.get(slug);
    const state = !db || db.status !== "published" ? "not_published" : db.source_hash === current ? "current" : "out_of_date";
    return { lesson, slug, state, questions: db?.question_count ?? 0 } as const;
  });
  const pending = rows.filter((r) => r.state !== "current").length;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/lessons">
      <h1 className="mb-2 text-3xl font-semibold">Lesson checks</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        The questions at the end of each lesson. Signed-in readers can save their answers to My Journey, where the server
        checks them; answer keys never reach the browser from here. Saving works only for a lesson whose questions match
        the published version. Practice never counts towards milestones.
      </p>
      {done === "published" ? (
        <p role="status" className={notice}>
          Lesson checks published. Readers can save their answers to every lesson listed as up to date.
        </p>
      ) : null}
      {error ? <p className={notice}>The published checks could not be loaded. Reload the page to try again.</p> : null}

      <section aria-labelledby="checks-title" className="mb-10">
        <h2 id="checks-title" className="mb-4 text-2xl font-semibold">
          Work and career learning path
        </h2>
        <ul className="grid gap-3" data-testid="lesson-checks">
          {rows.map((r) => (
            <li key={r.slug} className={card}>
              <p className="text-sm text-ink-secondary">
                <code>{r.slug}</code> · {r.lesson.questions.length} questions on the site
              </p>
              <h3 className="text-lg font-semibold">
                <Link href={lessonPath(r.lesson.slug)}>{r.lesson.title}</Link>
              </h3>
              <p data-testid={`lesson-check-${r.lesson.slug}`}>
                {r.state === "current"
                  ? `Published and up to date (${r.questions} questions).`
                  : r.state === "out_of_date"
                    ? "Changed on the site since it was published. Readers cannot save answers until it is published again."
                    : "Not published. Readers cannot save answers yet."}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {canPublish ? (
        <section aria-labelledby="publish-title" className="max-w-2xl">
          <h2 id="publish-title" className="mb-2 text-2xl font-semibold">
            Publish the lesson checks
          </h2>
          <p className="mb-4 text-ink-secondary">
            {pending === 0
              ? "Every check is up to date. Publishing again changes nothing."
              : `${pending} of ${rows.length} checks need publishing.`}{" "}
            Publishing copies the questions, explanations and answers exactly as they are on the site. A changed question
            gets a new version; answers saved earlier keep the version they were given.
          </p>
          <StudioForm action={publishLessonChecks} submitLabel="Publish lesson checks" testId="publish-lesson-checks">
            <label className="flex items-center gap-2" htmlFor="confirm-publish">
              <input id="confirm-publish" type="checkbox" name="confirm" value="yes" className="h-5 w-5" />
              Yes, I have read the questions and answers on the lesson pages
            </label>
          </StudioForm>
        </section>
      ) : (
        <p className="max-w-prose">A senior editor or admin publishes lesson checks.</p>
      )}
    </StudioChrome>
  );
}
