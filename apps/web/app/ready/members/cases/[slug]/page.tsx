import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseRunner } from "../../../../../components/ready/CaseRunner";
import { EarlyAccessNotice, MembersNotConfigured } from "../../../../../components/ready/EarlyAccess";
import { requireMember } from "../../../../../lib/auth/member";
import { AREA_TEXT } from "../../../../../lib/readiness/cases";
import { asReadinessCase, parseMemberDocument } from "../../../../../lib/readiness/members";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Readiness case · Early access", robots: { index: false, follow: false } };

/** RDY-07 early-access case (Home, Conflict), for signed-in readers only. */
export default async function MemberCasePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireMember(`/ready/members/cases/${encodeURIComponent(slug)}`);
  if (ctx.kind === "not_configured") return <MembersNotConfigured title="Readiness case" />;
  const { data } = await ctx.supabase.rpc("member_document", { p_slug: slug });
  const doc = parseMemberDocument(data);
  if (!doc || doc.kind !== "case") notFound();
  const c = asReadinessCase(doc);
  return (
    <article aria-labelledby="case-title" className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/ready">Be ready</Link> › <Link href="/ready/members">Early access</Link>
      </p>
      <p className="text-sm text-ink-secondary">
        {AREA_TEXT[c.area]} · about {c.minutes} minutes · a made-up scenario
      </p>
      <h1 id="case-title" className="mb-3 text-4xl font-semibold">
        {c.title}
      </h1>
      <EarlyAccessNotice />
      <p className="my-6 text-lg">
        <strong>Your role:</strong> {c.role}
      </p>
      <CaseRunner readinessCase={c} />
    </article>
  );
}
