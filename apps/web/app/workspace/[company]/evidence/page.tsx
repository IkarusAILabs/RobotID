import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddEvidenceForm } from "../../../../components/marketplace/AddEvidenceForm";
import { AttachForm, RemoveStatement, StatementForm, type ClaimOwner } from "../../../../components/marketplace/ClaimForms";
import { AssuranceLabel, ClaimText, DocumentText } from "../../../../components/marketplace/ClaimParts";
import { ConfirmAction } from "../../../../components/marketplace/ConfirmAction";
import { WorkspaceChrome, WorkspaceUnavailable } from "../../../../components/marketplace/WorkspaceChrome";
import { CheckboxField, FileField, SelectField, TextArea, TextField } from "../../../../components/studio/fields";
import { card, notice } from "../../../../components/ui-classes";
import { formatWhen } from "../../../../lib/learning/checks";
import { DOCUMENT_TYPES, formatSize, OPINIONS, type StoredDocument } from "../../../../lib/marketplace/assurance";
import { loadCompanyAssurance, requireWorkspace } from "../../../../lib/marketplace/session";
import { withdrawEvidence } from "./actions";

export const metadata: Metadata = { title: "Company evidence", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  added: "The document is added. Now choose it for a statement, here or on the page of a solution.",
  withdrawn: "The document is withdrawn and its file is deleted.",
  file_left: "The document is withdrawn. Its file could not be deleted just now. It is on our list of files to delete.",
  saved: "Saved.",
  removed: "The statement is removed.",
  documents: "The documents are saved. We review them once you have submitted a solution.",
};

/** /workspace/[company]/evidence: the documents of the company, our answers, and statements about the company itself. */
export default async function EvidencePage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { company: id } = await params;
  const query = await searchParams;
  const ctx = await requireWorkspace(`/workspace/${encodeURIComponent(id)}/evidence`);
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Evidence" />;
  const company = ctx.workspace.companies.find((c) => c.id === id && c.active);
  if (!company) notFound();
  const data = await loadCompanyAssurance(ctx.supabase, id);
  if (!data) return <WorkspaceUnavailable kind="failed" title="Evidence" />;
  const done = typeof query.done === "string" ? DONE[query.done] : undefined;
  const current = data.documents.filter((d) => !d.withdrawnAt);
  const withdrawn = data.documents.filter((d) => d.withdrawnAt);
  const owner: ClaimOwner = { company: id, solution: null, revision: data.revision, page: "evidence" };
  const frameworks = data.frameworks.filter((f) => f.appliesTo !== "product" && !data.claims.some((c) => c.code === f.code));

  return (
    <WorkspaceChrome email={ctx.email} companies={ctx.workspace.companies} company={company} page="evidence">
      <h1 className="mb-2 break-words text-3xl font-semibold">Evidence of {company.name}</h1>
      <div className="mb-6 max-w-prose">
        <p className="mb-2">
          Documents that support what you state about standards, laws and cybersecurity. Add a document here, then choose it for each
          statement it supports. <Link href="/trust">What the labels mean</Link>
        </p>
        <p>
          <strong>We never publish the file.</strong> Members of your company can open it. So can our evidence reviewers, while a
          solution that names it is waiting or published. Readers see its title, issuer, number, what it covers and its dates.
        </p>
      </div>
      {done ? (
        <p role="status" className={notice} data-testid="evidence-done">
          {done}
        </p>
      ) : null}

      {data.answers.length > 0 ? (
        <section aria-labelledby="answers-title" className="mb-10 max-w-prose" data-testid="evidence-answers">
          <h2 id="answers-title" className="mb-2 text-2xl font-semibold">
            What we found
          </h2>
          <ul className="grid gap-4">
            {data.answers.map((a, i) => (
              <li key={i} className={card}>
                <p className="break-words font-medium">
                  {OPINIONS[a.opinion] ?? "Reviewed"}: {a.document}
                </p>
                <p className="break-words text-sm text-ink-secondary">
                  For {a.about}, {a.solution || "about the company"}, on {formatWhen(a.at)}
                </p>
                {a.opinion === "independently_assessed" && a.level === "document_verified" ? (
                  <p>A second reviewer has to agree. Until then it counts as “Document verified”.</p>
                ) : null}
                {a.note ? <p className="mt-2 whitespace-pre-line break-words">{a.note}</p> : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm">An answer no longer counts once the statement, the product version or the document changes.</p>
        </section>
      ) : null}

      <section aria-labelledby="documents-title" className="mb-10 max-w-prose">
        <h2 id="documents-title" className="mb-2 text-2xl font-semibold">
          Documents ({current.length})
        </h2>
        {current.length === 0 ? <p>None yet.</p> : null}
        <ul className="grid gap-4" data-testid="evidence-documents">
          {current.map((d) => (
            <li key={d.id} className={card}>
              <DocumentText document={d}>
                {d.expired ? (
                  <p className="mt-1">
                    <AssuranceLabel label="expired" />
                  </p>
                ) : null}
                <p className="my-2 text-sm">
                  {/* A plain link: the address answers with the file, so it must not be fetched ahead. */}
                  <a href={`/workspace/evidence/${d.id}`}>
                    Download {d.title} ({d.fileType.toUpperCase()}, {formatSize(d.fileSize)})
                  </a>
                  . Added {formatWhen(d.uploadedAt)}. {usedText(d)}
                </p>
              </DocumentText>
              {d.canWithdraw ? (
                <ConfirmAction
                  action={withdrawEvidence}
                  title="Withdraw this document?"
                  body="It stops supporting your statements at once, also on a published page. The file is deleted. If a submitted version named it or we reviewed it, its description is kept, so that what was published can still be followed up. This cannot be undone."
                  confirmLabel="Yes, withdraw it"
                  submitLabel={`Withdraw ${d.title}`}
                >
                  <input type="hidden" name="company" value={id} />
                  <input type="hidden" name="document" value={d.id} />
                </ConfirmAction>
              ) : (
                <p className="text-sm">An admin or owner can withdraw it.</p>
              )}
            </li>
          ))}
        </ul>
        {withdrawn.length > 0 ? (
          <details className="mt-4">
            <summary className="cursor-pointer py-2">Withdrawn ({withdrawn.length})</summary>
            <ul className="grid gap-4">
              {withdrawn.map((d) => (
                <li key={d.id} className={card}>
                  <DocumentText document={d}>
                    <p className="text-sm">Withdrawn {formatWhen(d.withdrawnAt)}</p>
                  </DocumentText>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section aria-labelledby="add-document-title" className="mb-10 max-w-prose">
        <h2 id="add-document-title" className="mb-2 text-2xl font-semibold">
          Add a document
        </h2>
        <p className="mb-4">What you enter cannot be changed later. To correct it, withdraw the document and add it again.</p>
        {/* The key empties the form after each change: a description and a permission belong to one file. */}
        <AddEvidenceForm key={data.documents.map((d) => d.id).join()}>
          <input type="hidden" name="company" value={id} />
          <FileField
            id="file"
            name="file"
            label="File"
            hint="PDF, PNG or JPEG, up to 8 MB. Remove personal details that we do not need, and nothing that it is about."
            accept="application/pdf,image/png,image/jpeg"
          />
          <SelectField
            id="type"
            name="type"
            label="Kind of document"
            options={Object.entries(DOCUMENT_TYPES).map(([value, label]) => ({ value, label }))}
            placeholder="Choose one"
          />
          <TextField id="title" name="title" label="Title" hint="As it is written on the document. 3 to 160 characters." />
          <TextField id="issuer" name="issuer" label="Issued by" hint="The organisation that wrote or signed it. Your own name if it was you." />
          <TextField id="reference" name="reference" label="Certificate or report number" hint="If it has one." />
          <TextArea
            id="scope"
            name="scope"
            label="What it covers"
            hint="The products, versions or sites named in it. 10 to 600 characters."
            rows={3}
          />
          <TextField id="issued_on" name="issued_on" type="date" label="Issued on" />
          <TextField id="expires_on" name="expires_on" type="date" label="Expires on" hint="Leave it empty if it has no expiry date." />
          <CheckboxField
            id="rights"
            name="rights"
            label="We may give you this document, it is genuine and complete, and you may publish what is entered above"
          />
        </AddEvidenceForm>
      </section>

      <section aria-labelledby="company-claims-title" className="max-w-prose">
        <h2 id="company-claims-title" className="mb-2 text-2xl font-semibold">
          Standards for the company itself
        </h2>
        <p className="mb-4">
          Such as quality or information security management. They appear with the company, never as something a product has. A change
          reaches readers when you next submit a solution.
        </p>
        {data.claims.length === 0 ? <p className="mb-4">Nothing is stated yet.</p> : null}
        <ul className="mb-6 grid gap-6" data-testid="company-statements">
          {data.claims.map((c) => (
            <li key={c.id} className={card}>
              <h3 className="mb-2 break-words text-xl font-semibold">{c.name}</h3>
              <ClaimText claim={c} status={data.assurance.get(c.id)} />
              {data.canEdit ? (
                <div className="mt-4 grid gap-2">
                  <AttachForm owner={owner} claim={c} documents={data.documents} />
                  <details>
                    <summary className="cursor-pointer py-2">Change the statement about {c.name}</summary>
                    <StatementForm key={data.revision} owner={owner} claim={c} frameworks={[]} />
                  </details>
                  <RemoveStatement owner={owner} claim={c} />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        {data.canEdit ? (
          <>
            <h3 className="mb-2 text-xl font-semibold">Add a statement about the company</h3>
            <StatementForm key={data.revision} owner={owner} frameworks={frameworks} />
          </>
        ) : (
          <p>An admin or owner changes these.</p>
        )}
      </section>
    </WorkspaceChrome>
  );
}

function usedText(d: StoredDocument): string {
  const used = d.used === 0 ? "No statement uses it yet." : d.used === 1 ? "One statement uses it." : `${d.used} statements use it.`;
  return d.published ? `${used} A version that is waiting or published names it.` : used;
}
