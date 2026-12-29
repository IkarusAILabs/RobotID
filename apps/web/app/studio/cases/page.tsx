import type { Metadata } from "next";
import Link from "next/link";
import { CASE_DECISION_TYPE_VALUES } from "@platform/content-schema";
import { z } from "zod";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { TextArea } from "../../../components/studio/fields";
import { card, notice, secondaryButton } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { DECISION_TYPE_TEXT } from "../../../lib/cases/studies";
import { featureCaseStudy, importCaseStudies, withdrawCaseStudy } from "./actions";

export const metadata: Metadata = { title: "Case studies · Studio", robots: { index: false, follow: false } };

const RowsSchema = z.array(
  z.object({
    slug: z.string(),
    title: z.string(),
    status: z.enum(["published", "withdrawn"]),
    decision_type: z.enum(CASE_DECISION_TYPE_VALUES),
    minutes: z.number().int(),
    version: z.number().int(),
    // Absent until migration 20270107000001 is applied: the site and the database deploy separately.
    featured: z.boolean().optional(),
  }),
);

/**
 * Scored case studies (EP-23). Cases and their scoring keys live in the private content repository;
 * a senior editor imports them here. This page never shows a scoring key.
 */
export default async function StudioCasesPage({ searchParams }: { searchParams: Promise<{ done?: string; n?: string }> }) {
  const ctx = await requireStudio("/studio/cases");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Case studies" />;
  const { done, n } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_case_studies");
  const parsed = RowsSchema.safeParse(data);
  const rows = parsed.success ? parsed.data : [];
  const canManage = ctx.role === "senior_editor" || ctx.admin;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/cases">
      <h1 className="mb-2 text-3xl font-semibold">Case studies</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Readers work through these at <Link href="/case-studies">/case-studies</Link>. The reasons they choose are scored on
        the server against a key that is never shown. Keep case files out of the public code: they hold the keys.
      </p>
      {done === "imported" ? (
        <p role="status" className={notice}>
          Imported {/^\d+$/.test(n ?? "") ? n : "the"} case{n === "1" ? "" : "s"}. Readers can open {n === "1" ? "it" : "them"} now.
        </p>
      ) : null}
      {done === "withdrawn" ? (
        <p role="status" className={notice}>
          The case is off the site. Readers keep the results they already have.
        </p>
      ) : null}
      {done === "featured" ? (
        <p role="status" className={notice}>
          The case is now on the <Link href="/">home page</Link>. It replaces any case featured before.
        </p>
      ) : null}
      {done === "unfeatured" ? (
        <p role="status" className={notice}>
          No case is featured on the home page now. Readers can still open the case.
        </p>
      ) : null}
      {error ? <p className={notice}>The case studies could not be loaded. Reload the page to try again.</p> : null}

      <section aria-labelledby="cases-title" className="mb-10">
        <h2 id="cases-title" className="mb-4 text-2xl font-semibold">
          Case studies ({rows.length})
        </h2>
        {rows.length === 0 ? <p>No case studies yet.</p> : null}
        <ul className="grid gap-3" data-testid="studio-cases">
          {rows.map((r) => (
            <li key={r.slug} className={card}>
              <p className="text-sm text-ink-secondary">
                {DECISION_TYPE_TEXT[r.decision_type]} · about {r.minutes} minutes · version {r.version} · {r.status}
                {r.featured ? " · on the home page" : ""}
              </p>
              <h3 className="text-lg font-semibold">
                {r.status === "published" ? <Link href={`/case-studies/${r.slug}`}>{r.title}</Link> : r.title}
              </h3>
              {canManage && r.status === "published" ? (
                <div className="flex flex-wrap gap-3">
                  <StudioForm
                    action={featureCaseStudy}
                    submitLabel={r.featured ? `Stop featuring “${r.title}”` : `Feature “${r.title}” on the home page`}
                    submitClassName={secondaryButton}
                  >
                    <input type="hidden" name="slug" value={r.slug} />
                    <input type="hidden" name="featured" value={r.featured ? "no" : "yes"} />
                  </StudioForm>
                  <StudioForm action={withdrawCaseStudy} submitLabel={`Withdraw “${r.title}”`} submitClassName={secondaryButton}>
                    <input type="hidden" name="slug" value={r.slug} />
                  </StudioForm>
                </div>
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
            Choose <code>content/case-studies.json</code>. A changed case becomes a new version; results already scored keep
            the version they were scored on. Each case must name who reviewed it and when; the reviewer cannot be the
            author. Readers can open the cases as soon as they are imported.
          </p>
          <StudioForm action={importCaseStudies} submitLabel="Import case studies" testId="cases-import-form">
            <div className="mb-4">
              <label htmlFor="cases-file" className="mb-1 block font-medium">
                JSON file
              </label>
              <input id="cases-file" name="file" type="file" accept="application/json,.json" />
            </div>
            <TextArea id="cases-json" name="json" label="Or paste the JSON" rows={6} />
          </StudioForm>
        </section>
      ) : (
        <p className="max-w-prose">A senior editor or admin imports case studies.</p>
      )}
    </StudioChrome>
  );
}
