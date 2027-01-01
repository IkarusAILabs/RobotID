import type { Metadata } from "next";
import Link from "next/link";
import { AttachForm, RemoveStatement, StatementForm, type ClaimOwner } from "../../../../../../components/marketplace/ClaimForms";
import { ClaimText } from "../../../../../../components/marketplace/ClaimParts";
import { SolutionFrame } from "../../../../../../components/marketplace/SolutionFrame";
import { WorkspaceUnavailable } from "../../../../../../components/marketplace/WorkspaceChrome";
import { card } from "../../../../../../components/ui-classes";
import { loadCompanyAssurance, requireSolution } from "../../../../../../lib/marketplace/session";

export const metadata: Metadata = { title: "Solution standards", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  saved: "Saved.",
  removed: "The statement is removed.",
  documents: "The documents are saved. We review them once you have submitted the solution.",
};

/** /workspace/[company]/solutions/[solution]/standards: what the company states about standards and laws. */
export default async function StandardsPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; solution: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireSolution(params, "standards");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Standards and laws" />;
  const { solution: s, company } = ctx;
  const evidence = await loadCompanyAssurance(ctx.supabase, company.id);
  const claims = (s.document.claims ?? []).filter((c) => c.subject === "framework");
  const owner: ClaimOwner = { company: company.id, solution: s.id, revision: s.revision, page: "standards" };
  const frameworks = (evidence?.frameworks ?? []).filter(
    (f) => f.appliesTo !== "organisation" && !claims.some((c) => c.code === f.code),
  );
  return (
    <SolutionFrame
      ctx={ctx}
      page="standards"
      title="Standards and laws"
      done={typeof query.done === "string" ? DONE[query.done] : undefined}
    >
      <div className="mb-6 max-w-prose">
        <p className="mb-2">
          State which standards, laws and markings concern this product, and what you have done about them. This is optional. Readers
          see it as your statement until we have checked a document for it. <Link href="/trust">What the labels mean</Link>
        </p>
        <p>
          A standard for an organisation, such as one for quality management, belongs on the page{" "}
          <Link href={`/workspace/${company.id}/evidence`}>Evidence</Link>.
        </p>
      </div>
      {claims.length === 0 ? <p className="mb-6">Nothing is stated yet.</p> : null}
      <ul className="mb-10 grid max-w-prose gap-6" data-testid="statements">
        {claims.map((c) => (
          <li key={c.id} className={card}>
            <h3 className="mb-2 break-words text-xl font-semibold">{c.name}</h3>
            <ClaimText claim={c} status={s.assurance.get(c.id)} />
            <div className="mt-4 grid gap-2">
              {evidence ? <AttachForm owner={owner} claim={c} documents={evidence.documents} /> : null}
              <details>
                <summary className="cursor-pointer py-2">Change the statement about {c.name}</summary>
                <p className="mb-3 text-sm">A change ends every check of its documents. We then look at them again.</p>
                <StatementForm key={s.revision} owner={owner} claim={c} frameworks={[]} />
              </details>
              <RemoveStatement owner={owner} claim={c} />
            </div>
          </li>
        ))}
      </ul>
      <section aria-labelledby="add-title" className="max-w-prose">
        <h3 id="add-title" className="mb-2 text-xl font-semibold">
          Add a statement
        </h3>
        {evidence ? (
          <StatementForm key={s.revision} owner={owner} frameworks={frameworks} />
        ) : (
          <p role="alert">The list of standards could not be loaded. Reload the page to try again.</p>
        )}
      </section>
    </SolutionFrame>
  );
}
