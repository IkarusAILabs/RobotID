import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { brand } from "@platform/ui";
import { CaseFeedback, CaseStudyRunner } from "../../../components/cases/CaseStudyRunner";
import { getSessionContext } from "../../../lib/auth/session";
import { CASE_SLUG, DECISION_TYPE_TEXT, parseCaseStudy } from "../../../lib/cases/studies";
import { pageMetadata } from "../../../lib/seo/site";

const loadCase = cache(async (slug: string) => {
  if (!CASE_SLUG.test(slug)) return { kind: "missing" as const };
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { kind: "not_configured" as const };
  const { data, error } = await session.supabase.rpc("case_study", { p_slug: slug });
  // A failure is not "no such case": the error page offers a retry and is not cached as a 404.
  if (error) throw new Error("case_study could not be loaded");
  const study = parseCaseStudy(data);
  if (!study) return { kind: "missing" as const };
  if (session.kind !== "signed_in") return { kind: "ok" as const, study, signedIn: false, reflection: undefined };
  // Undefined when it cannot be read: the note box is then left out, so it cannot overwrite a saved note.
  const note = await session.supabase.rpc("my_case_reflection", { p_slug: slug });
  const reflection = note.error ? undefined : ((note.data as string | null) ?? null);
  return { kind: "ok" as const, study, signedIn: true, reflection };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const loaded = await loadCase((await params).slug);
  if (loaded.kind !== "ok") return { title: "Case study", robots: { index: false } };
  const { study } = loaded;
  return pageMetadata({
    title: study.title,
    description: study.summary,
    path: `/case-studies/${study.slug}`,
    siteName: brand.productName,
    type: "article",
  });
}

/** CSE-01 one case study. Dynamic: the case and the reader's last result come from the database. */
export default async function CaseStudyPage({ params }: { params: Promise<{ slug: string }> }) {
  const loaded = await loadCase((await params).slug);
  if (loaded.kind === "missing") notFound();
  if (loaded.kind === "not_configured") {
    return (
      <div className="max-w-prose">
        <h1 className="mb-4 text-3xl font-semibold">Case study</h1>
        <p data-testid="service-not-configured">Case studies are not available on this copy of the site.</p>
      </div>
    );
  }
  const { study, signedIn, reflection } = loaded;
  const here = `/case-studies/${study.slug}`;

  return (
    <article aria-labelledby="case-title" className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/ready">Readiness Academy</Link> › <Link href="/case-studies">Scored case studies</Link>
      </p>
      <p className="text-sm text-ink-secondary">
        {DECISION_TYPE_TEXT[study.decision_type]} · about {study.minutes} minutes · the people and places are made up
      </p>
      <h1 id="case-title" className="mb-4 text-4xl font-semibold">
        {study.title}
      </h1>
      <p className="mb-4 text-lg">{study.summary}</p>
      <p className="mb-4">
        <strong>Your role:</strong> {study.learner_role}
      </p>
      <p className="mb-6 text-sm text-ink-secondary">
        There is no time limit. Your choices stay in this page until you ask for them to be scored, and are lost if you
        close it.{" "}
        {signedIn ? null : (
          <>
            <Link href={`/auth/sign-in?next=${encodeURIComponent(here)}`}>Sign in</Link> before you start if you want your
            reasons scored.
          </>
        )}
      </p>
      {study.lastResult ? (
        <details className="mb-6 rounded-lg border border-subtle bg-surface p-4" data-testid="case-last-result">
          <summary className="cursor-pointer font-medium">Your last scored result</summary>
          <div className="mt-3">
            <CaseFeedback feedback={study.lastResult} />
          </div>
        </details>
      ) : null}
      <CaseStudyRunner study={study} signedIn={signedIn} here={here} savedReflection={reflection} />
    </article>
  );
}
