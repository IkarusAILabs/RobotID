import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConceptImport } from "../../../../../components/studio/ConceptImport";
import { StudioChrome, StudioNotConfigured } from "../../../../../components/studio/StudioChrome";
import { notice } from "../../../../../components/ui-classes";
import { requireStudio } from "../../../../../lib/auth/studio";
import { isEmptyDraft, parseConceptDraft } from "../../../../../lib/studio/concept-elements";
import { UUID_PATTERN } from "../../../../../lib/studio/parse";
import { importConcept } from "./actions";

export const metadata: Metadata = { title: "Import a concept draft · Studio", robots: { index: false, follow: false } };
/** Several pages may be copied, each with its own time limit. */
export const maxDuration = 60;

/** DNX-01: a prepared draft fills an approved, empty concept. */
export default async function ConceptImportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) notFound();
  const ctx = await requireStudio(`/studio/concepts/${id}/import`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Import a concept draft" />;
  const { data, error } = await ctx.supabase.rpc("studio_concept", { p_id: id });
  const concept = error ? null : parseConceptDraft(data);
  if (!error && !concept) notFound();
  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/concepts">
      <p className="mb-2">
        <Link href={`/studio/concepts/${id}`}>{concept?.code_name ?? "The concept"}</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">Import a prepared draft</h1>
      {!concept ? (
        <p className={notice}>The concept could not be loaded. Reload the page to try again.</p>
      ) : !isEmptyDraft(concept) ? (
        <p className={notice}>
          A draft can be imported only into an approved concept that is still empty, so that it never overwrites work.
        </p>
      ) : (
        <>
          <p className="mb-6 max-w-prose">
            The file fills in the elements, the Dream, Nightmare and Dual use texts, the safeguards and the science panels.
            You become their author, so other people must review them. If anything is wrong, nothing is saved.
          </p>
          <ConceptImport action={importConcept} conceptId={concept.id} codeName={concept.code_name} />
        </>
      )}
    </StudioChrome>
  );
}
