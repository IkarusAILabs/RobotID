import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brand } from "@platform/ui";
import { CaseRunner } from "../../../../components/ready/CaseRunner";
import { AREA_TEXT, READINESS_CASES, findCase } from "../../../../lib/readiness/cases";
import { pageMetadata } from "../../../../lib/seo/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return READINESS_CASES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = findCase(slug);
  if (!c) return {};
  return pageMetadata({
    title: `${c.title} · Readiness case`,
    description: c.summary,
    path: `/ready/cases/${c.slug}`,
    siteName: brand.productName,
    type: "article",
  });
}

/** RDY-07 one readiness case. Static page; the decisions run in the browser. */
export default async function CasePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = findCase(slug);
  if (!c) notFound();
  return (
    <article aria-labelledby="case-title" className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/ready">Be ready</Link> › <Link href="/ready/cases">Readiness cases</Link>
      </p>
      <p className="text-sm text-ink-secondary">
        {AREA_TEXT[c.area]} · about {c.minutes} minutes · a made-up scenario
      </p>
      <h1 id="case-title" className="mb-3 text-4xl font-semibold">
        {c.title}
      </h1>
      <p className="mb-6 text-lg">
        <strong>Your role:</strong> {c.role}
      </p>
      <CaseRunner readinessCase={c} />
      <p className="mt-6 text-sm text-ink-secondary">
        General information, not advice for your situation. Written to our{" "}
        <Link href="/content-policy#readiness">readiness content policy</Link>.
      </p>
    </article>
  );
}
