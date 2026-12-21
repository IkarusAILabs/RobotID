import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { TextArea } from "../../../components/studio/fields";
import { card, notice } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { competencyName, levelLabel } from "../../../lib/learning/checks";
import { COMPETENCY_VALUES } from "@platform/content-schema";
import { importAssessedChecks } from "./actions";

export const metadata: Metadata = { title: "Assessed checks · Studio", robots: { index: false, follow: false } };

const RowsSchema = z.array(
  z.object({
    slug: z.string(),
    title: z.string(),
    status: z.string(),
    competency: z.enum(COMPETENCY_VALUES),
    level_no: z.number().int(),
    draw_count: z.number().int(),
    attempt_limit: z.number().int(),
    attempt_period_hours: z.number().int(),
    bank_size: z.number().int(),
  }),
);

/**
 * Assessed checks (held-out banks). The questions live in the private content repository, never in
 * the public code; a senior editor imports them here. This page shows settings and bank sizes only.
 */
export default async function StudioChecksPage({ searchParams }: { searchParams: Promise<{ done?: string; n?: string }> }) {
  const ctx = await requireStudio("/studio/checks");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Assessed checks" />;
  const { done, n } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_assessed_checks");
  const parsed = RowsSchema.safeParse(data);
  const rows = parsed.success ? parsed.data : [];
  const canManage = ctx.role === "senior_editor" || ctx.admin;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/checks">
      <h1 className="mb-2 text-3xl font-semibold">Assessed checks</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Each check tests one skill at one level with questions drawn from a held-out bank. Readers see them at{" "}
        <Link href="/ready/checks">/ready/checks</Link>. A bank needs at least twice as many questions as are drawn, so
        the re-check a week later can use questions the reader has not seen. Keep the banks out of the public code.
      </p>
      {done === "imported" ? (
        <p role="status" className={notice}>
          Imported {/^\d+$/.test(n ?? "") ? n : "the"} check{n === "1" ? "" : "s"}. Readers can take {n === "1" ? "it" : "them"} now.
        </p>
      ) : null}
      {error ? <p className={notice}>The checks could not be loaded. Reload the page to try again.</p> : null}

      <section aria-labelledby="checks-title" className="mb-10">
        <h2 id="checks-title" className="mb-4 text-2xl font-semibold">
          Published checks ({rows.length})
        </h2>
        {rows.length === 0 ? <p>No assessed checks yet.</p> : null}
        <ul className="grid gap-3" data-testid="studio-checks">
          {rows.map((r) => (
            <li key={r.slug} className={card}>
              <p className="text-sm text-ink-secondary">
                {competencyName(r.competency)} · Level {r.level_no}: {levelLabel(r.level_no)} · <code>{r.slug}</code>
              </p>
              <h3 className="text-lg font-semibold">
                <Link href={`/ready/checks/${r.slug}`}>{r.title}</Link>
              </h3>
              <p>
                Draws {r.draw_count} of {r.bank_size} questions · {r.attempt_limit} attempts per {r.attempt_period_hours} hours
              </p>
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
            Choose a <code>content/assessed-checks</code> file: there is one for each level. Checks with the same slug are updated; a changed question gets
            a new version, and questions left out are retired. Each check must name who reviewed its questions and when;
            the reviewer cannot be the author. Readers can take the checks as soon as they are imported.
          </p>
          <StudioForm action={importAssessedChecks} submitLabel="Import checks" testId="checks-import-form">
            <div className="mb-4">
              <label htmlFor="checks-file" className="mb-1 block font-medium">
                JSON file
              </label>
              <input id="checks-file" name="file" type="file" accept="application/json,.json" />
            </div>
            <TextArea id="checks-json" name="json" label="Or paste the JSON" rows={6} />
          </StudioForm>
        </section>
      ) : (
        <p className="max-w-prose">A senior editor or admin imports assessed checks.</p>
      )}
    </StudioChrome>
  );
}
