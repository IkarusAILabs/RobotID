import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaseRunner } from "../../../../components/ready/CaseRunner";
import { DraftBlocks } from "../../../../components/ready/DraftBlocks";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { notice, secondaryButton } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import { asReadinessCase, parseStudioDocuments } from "../../../../lib/readiness/members";

export const metadata: Metadata = { title: "Early-access preview · Studio", robots: { index: false, follow: false } };

/** Staff preview of one early-access document, with reviewers' notes. */
export default async function DraftPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireStudio(`/studio/drafts/${encodeURIComponent(slug)}`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Early-access preview" />;
  const { data } = await ctx.supabase.rpc("studio_member_documents");
  const doc = parseStudioDocuments(data).find((d) => d.slug === slug);
  if (!doc) notFound();

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/drafts">
      <p className="mb-2 text-sm">
        <Link href="/studio/drafts">Early-access content</Link>
      </p>
      <p className={notice} data-testid="draft-banner">
        <strong>Early access, under review.</strong> {doc.kind === "page" ? doc.body.status : null}
      </p>
      <h1 className="mb-2 mt-6 text-3xl font-semibold">{doc.title}</h1>
      {doc.kind === "page" ? (
        <>
          {doc.body.version ? <p className="mb-1 text-sm text-ink-secondary">{doc.body.version}</p> : null}
          {doc.body.jurisdiction ? (
            <p className="mb-4 text-sm text-ink-secondary">Jurisdiction: {doc.body.jurisdiction}</p>
          ) : null}
          <p className="mb-8">
            <a href={`/studio/drafts/${doc.slug}/review`} className={secondaryButton} download>
              Download the review copy (Markdown)
            </a>
          </p>
          <DraftBlocks sections={doc.body.sections} showNotes />
        </>
      ) : (
        <div className="mt-6 max-w-prose">
          <p className="mb-4">
            <strong>Role:</strong> {doc.body.role}
          </p>
          <CaseRunner readinessCase={asReadinessCase(doc)} />
        </div>
      )}
    </StudioChrome>
  );
}
