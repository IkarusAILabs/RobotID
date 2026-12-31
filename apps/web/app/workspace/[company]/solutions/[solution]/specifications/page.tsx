import type { Metadata } from "next";
import { SolutionFrame, SolutionTarget } from "../../../../../../components/marketplace/SolutionFrame";
import { WorkspaceUnavailable } from "../../../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../../../components/studio/StudioForm";
import { SelectField, TextField } from "../../../../../../components/studio/fields";
import { requireSolution } from "../../../../../../lib/marketplace/session";
import { BASIS_LABELS, MAX_SPECIFICATIONS } from "../../../../../../lib/marketplace/solutions";
import { saveSpecifications } from "../../actions";

export const metadata: Metadata = { title: "Solution specifications", robots: { index: false, follow: false } };

const BASIS = Object.entries(BASIS_LABELS).map(([value, label]) => ({ value, label }));
/** Empty rows offered after the saved ones. */
const SPARE_ROWS = 4;

/** /workspace/[company]/solutions/[solution]/specifications: numbers, each with how it is known. */
export default async function SpecificationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; solution: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireSolution(params, "specifications");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Specifications" />;
  const { solution: s, company } = ctx;
  const saved = s.document.specifications;
  const count = Math.min(saved.length + SPARE_ROWS, MAX_SPECIFICATIONS);
  const measures = s.options
    .filter((o) => o.kind === "measure")
    .map((o) => ({ value: o.code, label: o.unit ? `${o.name} (${o.unit})` : o.name }));

  return (
    <SolutionFrame ctx={ctx} page="specifications" title="Specifications" done={query.done === "saved" ? "Saved." : undefined}>
      <p className="mb-6 max-w-prose">
        Choose a measure from the list where you can, because its unit is fixed and buyers can compare it. For anything
        else, give your own name and unit. Clear a row to remove it. Save to get more empty rows, up to {MAX_SPECIFICATIONS}{" "}
        in all.
      </p>
      {/* The key starts the form again after a save: rows move up when one is cleared. */}
      <StudioForm key={s.revision} action={saveSpecifications} submitLabel="Save the specifications" testId="solution-specifications">
        <SolutionTarget company={company.id} solution={s.id} revision={s.revision} />
        {Array.from({ length: count }, (_, i) => {
          const row = saved[i];
          const n = i + 1;
          return (
            <fieldset key={i} className="mb-6 rounded border border-subtle p-4">
              <legend className="px-1 font-semibold">Specification {n}</legend>
              <div className="grid gap-x-6 md:grid-cols-2">
                <SelectField id={`measure_${i}`} name={`measure_${i}`} label={`Measure ${n}`} options={measures} placeholder="Something else" defaultValue={row?.measure} />
                <TextField id={`value_${i}`} name={`value_${i}`} label={`Value ${n}`} hint="A number, such as 12.5" defaultValue={row ? String(row.value) : ""} />
                <TextField id={`name_${i}`} name={`name_${i}`} label={`Own name ${n}`} hint="Only if the measure is not in the list" defaultValue={row?.measure ? "" : row?.name} />
                <TextField id={`unit_${i}`} name={`unit_${i}`} label={`Own unit ${n}`} hint="Only with your own name" defaultValue={row?.measure ? "" : row?.unit} />
                <SelectField id={`basis_${i}`} name={`basis_${i}`} label={`How ${n} is known`} options={BASIS} placeholder="Choose" defaultValue={row?.basis} />
                <TextField id={`conditions_${i}`} name={`conditions_${i}`} label={`Conditions ${n}`} hint="Such as load, speed or surface" defaultValue={row?.conditions} />
              </div>
            </fieldset>
          );
        })}
      </StudioForm>
    </SolutionFrame>
  );
}
