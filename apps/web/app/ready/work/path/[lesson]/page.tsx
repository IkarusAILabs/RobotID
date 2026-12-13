import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brand } from "@platform/ui";
import { RetrievalQuestions } from "../../../../../components/ready/RetrievalQuestions";
import { WORK_PATH, findLesson } from "../../../../../lib/readiness/work-path";
import { pageMetadata } from "../../../../../lib/seo/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return WORK_PATH.map((l) => ({ lesson: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ lesson: string }> }): Promise<Metadata> {
  const { lesson } = await params;
  const found = findLesson(lesson);
  if (!found) return {};
  return pageMetadata({
    title: `${found.lesson.title} · Work and career`,
    description: found.lesson.summary,
    path: `/ready/work/path/${found.lesson.slug}`,
    siteName: brand.productName,
    type: "article",
  });
}

/**
 * RDY-03 one lesson of the Work and career path, with retrieval questions. Static: saving answers
 * goes through a server action, so the page itself never reads the session.
 */
export default async function LessonPage({ params }: { params: Promise<{ lesson: string }> }) {
  const { lesson: slug } = await params;
  const found = findLesson(slug);
  if (!found) notFound();
  const { lesson, index } = found;
  const prev = WORK_PATH[index - 1];
  const next = WORK_PATH[index + 1];

  return (
    <article aria-labelledby="lesson-title" className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/ready">Be ready</Link> › <Link href="/ready/work">Work and career</Link> ›{" "}
        <Link href="/ready/work/path">Learning path</Link>
      </p>
      <p className="text-sm text-ink-secondary">
        Lesson {index + 1} of {WORK_PATH.length} · about {lesson.minutes} minutes
      </p>
      <h1 id="lesson-title" className="mb-4 text-4xl font-semibold">
        {lesson.title}
      </h1>
      <div className="space-y-3 text-lg [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6" data-testid="lesson-body">
        {lesson.body}
      </div>

      <section aria-labelledby="check-title" className="mt-10">
        <h2 id="check-title" className="mb-2 text-2xl font-semibold">
          Check what you remember
        </h2>
        <p className="mb-4 text-ink-secondary">
          Answering from memory helps it stick. Your answers stay in your browser unless you choose to save them.
        </p>
        <RetrievalQuestions questions={lesson.questions} lessonSlug={lesson.slug} />
      </section>

      <nav aria-label="Lessons" className="mt-10 flex flex-wrap justify-between gap-4 border-t border-subtle pt-4">
        {prev ? <Link href={`/ready/work/path/${prev.slug}`}>Previous: {prev.title}</Link> : <span />}
        {next ? (
          <Link href={`/ready/work/path/${next.slug}`} className="font-semibold">
            Next: {next.title}
          </Link>
        ) : (
          <Link href="/ready/cases" className="font-semibold">
            Next: practise with a readiness case
          </Link>
        )}
      </nav>
    </article>
  );
}
