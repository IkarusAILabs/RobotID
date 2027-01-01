import type { Metadata } from "next";
import { SOLUTION_STAGE_VALUES } from "@platform/content-schema";
import { ConfirmAction } from "../../../../../components/marketplace/ConfirmAction";
import { SolutionFrame, SolutionTarget } from "../../../../../components/marketplace/SolutionFrame";
import { WorkspaceUnavailable } from "../../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../../components/studio/StudioForm";
import { CheckboxField, SelectField, TextArea, TextField } from "../../../../../components/studio/fields";
import { dangerButton } from "../../../../../components/ui-classes";
import { requireSolution } from "../../../../../lib/marketplace/session";
import { DETAIL_FIELDS, STAGE_LABELS, type SolutionDocument, type TermKind } from "../../../../../lib/marketplace/solutions";
import { deleteSolution, saveDetails } from "../actions";

export const metadata: Metadata = { title: "Solution details", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  created: "Added. Describe it below. You can save an unfinished text and come back.",
  saved: "Saved.",
};
const TERM_GROUPS: { kind: TermKind; legend: string }[] = [
  { kind: "robot_type", legend: "Type of robot" },
  { kind: "industry", legend: "Industries it is meant for" },
  { kind: "problem", legend: "Kinds of problem it solves" },
];

/** /workspace/[company]/solutions/[solution]: the texts, the stage and what the solution is sorted under. */
export default async function SolutionDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; solution: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireSolution(params, "");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Solution" />;
  const { solution: s, company } = ctx;
  const chosen = new Set(s.document.terms.map((t) => t.code));
  const target = <SolutionTarget company={company.id} solution={s.id} revision={s.revision} />;

  return (
    <SolutionFrame ctx={ctx} page="" title="Details" done={typeof query.done === "string" ? DONE[query.done] : undefined}>
      <StudioForm key={s.revision} action={saveDetails} submitLabel="Save the details" testId="solution-details">
        {target}
        <Texts document={s.document} group="about" />
        <SelectField
          id="stage"
          name="stage"
          label="Development stage"
          hint="Choose what is true today, not what is planned."
          options={SOLUTION_STAGE_VALUES.map((v) => ({ value: v, label: STAGE_LABELS[v] }))}
          placeholder="Choose a stage"
          defaultValue={s.document.stage}
        />
        {TERM_GROUPS.map((g) => (
          <fieldset key={g.kind} className="mb-6">
            <legend className="mb-2 font-semibold">{g.legend}</legend>
            {s.options
              .filter((o) => o.kind === g.kind)
              .map((o) => (
                <CheckboxField key={o.code} id={`term_${o.code}`} name="terms" value={o.code} label={o.name} defaultChecked={chosen.has(o.code)} />
              ))}
          </fieldset>
        ))}
        <h3 className="mb-2 mt-8 text-xl font-semibold">The problem and the solution</h3>
        <Texts document={s.document} group="problem" />
      </StudioForm>
      {s.canDelete ? (
        <section aria-labelledby="delete-title" className="mt-12 max-w-prose">
          <h2 id="delete-title" className="mb-2 text-2xl font-semibold">
            Delete this solution
          </h2>
          {s.listing.published ? (
            <p>It is published. Withdraw the listing first, on the “Publish” page.</p>
          ) : (
            <ConfirmAction
              action={deleteSolution}
              title="Delete this solution?"
              body="Its texts, specifications, images and earlier versions are deleted for everyone in the company. This cannot be undone."
              confirmLabel="Yes, delete it"
              submitLabel="Delete the solution"
              submitClassName={dangerButton}
              fields={["confirmName"]}
              testId="delete-solution"
            >
              {target}
              <TextField id="confirmName" name="confirmName" label="Type the name of the solution to confirm" />
            </ConfirmAction>
          )}
        </section>
      ) : null}
    </SolutionFrame>
  );
}

function Texts({ document: d, group }: { document: SolutionDocument; group: "about" | "problem" }) {
  return DETAIL_FIELDS.filter((f) => f.group === group).map((f) => {
    const shared = { id: f.name, name: f.name, label: f.label, defaultValue: d.texts[f.name], ...("hint" in f ? { hint: f.hint } : {}) };
    if (f.kind === "text") return <TextArea key={f.name} {...shared} rows={f.max > 2000 ? 8 : 4} />;
    return <TextField key={f.name} {...shared} type={f.kind === "url" ? "url" : "text"} required={f.name === "name"} />;
  });
}
