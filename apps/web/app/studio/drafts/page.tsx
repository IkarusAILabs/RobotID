import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { TextArea } from "../../../components/studio/fields";
import { card, notice, secondaryButton } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { AREA_TEXT } from "../../../lib/readiness/cases";
import { memberHref, parseStudioDocuments } from "../../../lib/readiness/members";
import { deleteMemberDocument, importMemberDocuments } from "./actions";

export const metadata: Metadata = { title: "Early-access content · Studio", robots: { index: false, follow: false } };

/** Early-access content for signed-in readers: import from the private repository, preview, remove. */
export default async function DraftsPage({ searchParams }: { searchParams: Promise<{ done?: string; n?: string }> }) {
  const ctx = await requireStudio("/studio/drafts");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Early-access content" />;
  const { done, n } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_member_documents");
  const docs = parseStudioDocuments(data);
  const canManage = ctx.role === "senior_editor" || ctx.admin;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/drafts">
      <h1 className="mb-2 text-3xl font-semibold">Early-access content</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Guides and cases that signed-in readers see at <Link href="/ready/members">/ready/members</Link> while their reviews
        are finished (readiness content policy §9). The text lives in the private content repository, not in the public
        code. Reviewers&apos; notes are shown here and in the review copy, never to readers.
      </p>
      {done === "imported" ? (
        <p role="status" className={notice}>
          Imported {/^\d+$/.test(n ?? "") ? n : "the"} document{n === "1" ? "" : "s"}. Readers see the new text now.
        </p>
      ) : null}
      {done === "removed" ? (
        <p role="status" className={notice}>
          Document removed. Readers no longer see it.
        </p>
      ) : null}
      {error ? <p className={notice}>The documents could not be loaded. Reload the page to try again.</p> : null}

      <section aria-labelledby="docs-title" className="mb-10">
        <h2 id="docs-title" className="mb-4 text-2xl font-semibold">
          Documents ({docs.length})
        </h2>
        {docs.length === 0 ? <p>No early-access documents yet. Import the file from the private content repository below.</p> : null}
        <ul className="grid gap-4" data-testid="member-docs">
          {docs.map((d) => (
            <li key={d.slug} className={card}>
              <p className="text-sm text-ink-secondary">
                {d.kind === "page" ? "Guide" : "Case"} · {AREA_TEXT[d.area]} · <code>{d.slug}</code>
              </p>
              <h3 className="text-xl font-semibold">
                <Link href={`/studio/drafts/${d.slug}`}>{d.title}</Link>
              </h3>
              <p className="text-sm">
                Readers see it at <Link href={memberHref(d)}>{memberHref(d)}</Link>
                {d.kind === "page" ? (
                  <>
                    {" "}
                    · <a href={`/studio/drafts/${d.slug}/review`} download>Download the review copy</a>
                  </>
                ) : null}
              </p>
              {canManage ? (
                <StudioForm action={deleteMemberDocument} submitLabel="Remove from early access"
                  submitClassName={secondaryButton} className="mt-3" testId={`remove-${d.slug}`}>
                  <input type="hidden" name="slug" value={d.slug} />
                  <label className="flex items-center gap-2" htmlFor={`confirm-${d.slug}`}>
                    <input id={`confirm-${d.slug}`} type="checkbox" name="confirm" value="yes" className="h-5 w-5" />
                    Yes, remove “{d.title}” for readers
                  </label>
                </StudioForm>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {canManage ? (
        <section aria-labelledby="import-title" className="max-w-2xl">
          <h2 id="import-title" className="mb-2 text-2xl font-semibold">
            Import from the private content repository
          </h2>
          <p className="mb-4 text-ink-secondary">
            Choose <code>content/members-content.json</code>. Documents with the same slug are replaced; others are added.
          </p>
          <StudioForm action={importMemberDocuments} submitLabel="Import" testId="import-form">
            <div className="mb-4">
              <label htmlFor="import-file" className="mb-1 block font-medium">
                JSON file
              </label>
              <input id="import-file" name="file" type="file" accept="application/json,.json" />
            </div>
            <TextArea id="import-json" name="json" label="Or paste the JSON" rows={6} />
          </StudioForm>
        </section>
      ) : (
        <p className="max-w-prose">A senior editor or admin imports and removes early-access content.</p>
      )}
    </StudioChrome>
  );
}
