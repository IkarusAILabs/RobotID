import type { Metadata } from "next";
import Link from "next/link";
import { AttachForm, OwnerFields, type ClaimOwner } from "../../../../../../components/marketplace/ClaimForms";
import { AssuranceLabel } from "../../../../../../components/marketplace/ClaimParts";
import { SolutionFrame } from "../../../../../../components/marketplace/SolutionFrame";
import { WorkspaceUnavailable } from "../../../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../../../components/studio/StudioForm";
import { SelectField, TextArea } from "../../../../../../components/studio/fields";
import { card } from "../../../../../../components/ui-classes";
import { CONTROLS } from "../../../../../../lib/marketplace/assurance";
import { loadCompanyAssurance, requireSolution } from "../../../../../../lib/marketplace/session";
import { saveSecurity } from "../../../evidence/actions";

export const metadata: Metadata = { title: "Solution cybersecurity", robots: { index: false, follow: false } };

const OPTIONS = Object.entries(CONTROLS).map(([value, label]) => ({ value, label }));
const DONE: Record<string, string> = {
  saved: "Saved.",
  documents: "The documents are saved. We review them once you have submitted the solution.",
};

/** /workspace/[company]/solutions/[solution]/security: one answer for each cybersecurity topic. */
export default async function SecurityPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; solution: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireSolution(params, "security");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Cybersecurity" />;
  const { solution: s, company } = ctx;
  const evidence = await loadCompanyAssurance(ctx.supabase, company.id);
  const claims = (s.document.claims ?? []).filter((c) => c.subject === "security");
  const stated = claims.filter((c) => c.answer === "declared");
  const owner: ClaimOwner = { company: company.id, solution: s.id, revision: s.revision, page: "security" };
  return (
    <SolutionFrame ctx={ctx} page="security" title="Cybersecurity" done={typeof query.done === "string" ? DONE[query.done] : undefined}>
      <div className="mb-6 max-w-prose">
        <p className="mb-2">
          Answer for the product version you offer today. A topic without an answer is shown to readers as not provided. We do not
          give a score. <Link href="/trust">What the labels mean</Link>
        </p>
        <p>
          <strong>All of this is published.</strong> Do not write anything that would help somebody attack a robot in use, such as a
          weakness that is not fixed yet or a password.
        </p>
      </div>
      <StudioForm key={s.revision} action={saveSecurity} submitLabel="Save the answers" testId="solution-security-form">
        <OwnerFields owner={owner} />
        {s.options
          .filter((o) => o.kind === "security")
          .map((o) => {
            const c = claims.find((x) => x.code === o.code);
            return (
              <fieldset key={o.code} className="mb-6">
                <legend className="text-lg font-semibold">{o.name}</legend>
                <p className="mb-2 text-sm text-ink-secondary">{o.hint}</p>
                <input type="hidden" name="topic" value={o.code} />
                <SelectField
                  id={`answer_${o.code}`}
                  name={`answer_${o.code}`}
                  label={`${o.name}: your answer`}
                  options={OPTIONS}
                  placeholder="Not answered yet"
                  defaultValue={c ? c.control || c.answer : undefined}
                />
                <TextArea
                  id={`detail_${o.code}`}
                  name={`detail_${o.code}`}
                  label={`${o.name}: how it is done, what is missing, or why it does not apply`}
                  rows={3}
                  defaultValue={c?.detail}
                />
              </fieldset>
            );
          })}
      </StudioForm>
      {evidence && stated.length > 0 ? (
        <section aria-labelledby="documents-title" className="mt-10 max-w-prose">
          <h3 id="documents-title" className="mb-2 text-xl font-semibold">
            Documents for these answers
          </h3>
          <ul className="grid gap-4" data-testid="security-documents">
            {stated.map((c) => (
              <li key={c.id} className={card}>
                <p className="font-semibold">{c.name}</p>
                <p className="my-1">
                  <AssuranceLabel label={s.assurance.get(c.id)?.label} />
                </p>
                <AttachForm owner={owner} claim={c} documents={evidence.documents} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </SolutionFrame>
  );
}
