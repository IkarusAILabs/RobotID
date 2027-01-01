import type { Metadata } from "next";
import { CAPABILITY_ANSWER_VALUES } from "@platform/content-schema";
import { SolutionFrame, SolutionTarget } from "../../../../../../components/marketplace/SolutionFrame";
import { WorkspaceUnavailable } from "../../../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../../../components/studio/StudioForm";
import { SelectField, TextArea } from "../../../../../../components/studio/fields";
import { requireSolution } from "../../../../../../lib/marketplace/session";
import { ANSWER_LABELS } from "../../../../../../lib/marketplace/solutions";
import { saveCapabilities } from "../../actions";

export const metadata: Metadata = { title: "Solution capabilities", robots: { index: false, follow: false } };

const OPTIONS = CAPABILITY_ANSWER_VALUES.map((value) => ({ value, label: ANSWER_LABELS[value] }));

/** /workspace/[company]/solutions/[solution]/capabilities: one answer for each topic. */
export default async function CapabilitiesPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; solution: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireSolution(params, "capabilities");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Capabilities" />;
  const { solution: s, company } = ctx;

  return (
    <SolutionFrame ctx={ctx} page="capabilities" title="Capabilities" done={query.done === "saved" ? "Saved." : undefined}>
      <p className="mb-6 max-w-prose">
        Describe what the version you offer does today. If you cannot say something, choose that you do not disclose it.
        Readers will see that answer.
      </p>
      <StudioForm key={s.revision} action={saveCapabilities} submitLabel="Save the capabilities" testId="solution-capabilities">
        <SolutionTarget company={company.id} solution={s.id} revision={s.revision} />
        {s.options
          .filter((o) => o.kind === "capability")
          .map((o) => {
            const c = s.document.capabilities.find((x) => x.topic === o.code);
            return (
              <fieldset key={o.code} className="mb-6">
                <legend className="text-lg font-semibold">{o.name}</legend>
                <p className="mb-2 text-sm text-ink-secondary">{o.hint}</p>
                <input type="hidden" name="topic" value={o.code} />
                <SelectField id={`answer_${o.code}`} name={`answer_${o.code}`} label={`${o.name}: your answer`} options={OPTIONS} placeholder="Not answered yet" defaultValue={c?.answer} />
                <TextArea id={`detail_${o.code}`} name={`detail_${o.code}`} label={`${o.name}: description, or why it does not apply`} rows={3} defaultValue={c?.detail} />
              </fieldset>
            );
          })}
      </StudioForm>
    </SolutionFrame>
  );
}
