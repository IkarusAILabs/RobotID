import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DraftBlocks } from "../../../../components/ready/DraftBlocks";
import { EarlyAccessNotice, MembersNotConfigured } from "../../../../components/ready/EarlyAccess";
import { requireMember } from "../../../../lib/auth/member";
import { parseMemberDocument } from "../../../../lib/readiness/members";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Early access · Be ready", robots: { index: false, follow: false } };

/** An early-access guide page (e.g. Home and personal safety), for signed-in readers only. */
export default async function MemberGuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireMember(`/ready/members/${encodeURIComponent(slug)}`);
  if (ctx.kind === "not_configured") return <MembersNotConfigured title="Early access" />;
  const { data } = await ctx.supabase.rpc("member_document", { p_slug: slug });
  const doc = parseMemberDocument(data);
  if (!doc || doc.kind !== "page") notFound();
  return (
    <article aria-labelledby="guide-title">
      <p className="mb-2 text-sm">
        <Link href="/ready">Be ready</Link> › <Link href="/ready/members">Early access</Link>
      </p>
      <h1 id="guide-title" className="mb-4 text-4xl font-semibold">
        {doc.title}
      </h1>
      <EarlyAccessNotice />
      <div className="mt-8">
        <DraftBlocks sections={doc.body.sections} showNotes={false} />
      </div>
    </article>
  );
}
