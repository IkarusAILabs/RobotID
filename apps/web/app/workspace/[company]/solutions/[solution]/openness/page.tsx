import type { Metadata } from "next";
import Link from "next/link";
import { SolutionFrame, SolutionTarget } from "../../../../../../components/marketplace/SolutionFrame";
import { WorkspaceUnavailable } from "../../../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../../../components/studio/StudioForm";
import { SelectField, TextArea, TextField } from "../../../../../../components/studio/fields";
import { OPENNESS, PARTS, UPKEEP, type Part } from "../../../../../../lib/marketplace/commercial";
import { requireSolution } from "../../../../../../lib/marketplace/session";
import { saveOpenness } from "../../actions";

export const metadata: Metadata = { title: "Solution openness", robots: { index: false, follow: false } };

const options = (list: Record<string, string>) => Object.entries(list).map(([value, label]) => ({ value, label }));

/** /workspace/[company]/solutions/[solution]/openness: hardware, firmware and software, each with its own answer. */
export default async function OpennessPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; solution: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireSolution(params, "openness");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Openness" />;
  const { solution: s, company } = ctx;
  return (
    <SolutionFrame ctx={ctx} page="openness" title="Openness" done={query.done === "saved" ? "Saved." : undefined}>
      <div className="mb-6 max-w-prose">
        <p className="mb-2">
          Say whether others can see and use the design. None of it is required, and being closed is a proper answer. What you leave
          empty is shown as not provided.
        </p>
        <p className="mb-2">
          A licence that forbids commercial use, or any other use, is “Partly open”. So is source that only customers can see.
        </p>
        <p>
          The list of software components (SBOM) and how you follow weaknesses in them belong under{" "}
          <Link href={`/workspace/${company.id}/solutions/${s.id}/security`}>Cybersecurity</Link>.
        </p>
      </div>
      <StudioForm key={s.revision} action={saveOpenness} submitLabel="Save the answers" testId="solution-openness-form">
        <SolutionTarget company={company.id} solution={s.id} revision={s.revision} />
        {(Object.keys(PARTS) as Part[]).map((part) => {
          const name = PARTS[part];
          const p = s.document.openness?.find((x) => x.part === part);
          return (
            <fieldset key={part} className="mb-8">
              <legend className="mb-2 text-lg font-semibold">{name}</legend>
              <SelectField
                id={`${part}_openness`}
                name={`${part}_openness`}
                label={`${name}: your answer`}
                options={options(OPENNESS)}
                placeholder="Not answered yet"
                defaultValue={p?.openness}
              />
              <TextField
                id={`${part}_licence`}
                name={`${part}_licence`}
                label={`${name}: licence`}
                hint="Its usual short name, such as Apache-2.0 or CERN-OHL-S-2.0."
                defaultValue={p?.licence}
              />
              <TextField
                id={`${part}_repository_url`}
                name={`${part}_repository_url`}
                label={`${name}: where the source is published`}
                hint="Starts with https://"
                type="url"
                defaultValue={p?.repositoryUrl}
              />
              <SelectField
                id={`${part}_upkeep`}
                name={`${part}_upkeep`}
                label={`${name}: upkeep of the source`}
                options={options(UPKEEP)}
                placeholder="Not provided"
                defaultValue={p?.upkeep}
              />
              <TextField id={`${part}_last_release`} name={`${part}_last_release`} label={`${name}: last release`} hint="Its name or number." defaultValue={p?.lastRelease} />
              <TextField
                id={`${part}_last_release_on`}
                name={`${part}_last_release_on`}
                label={`${name}: day of the last release`}
                type="date"
                defaultValue={p?.lastReleaseOn}
              />
              <TextArea
                id={`${part}_detail`}
                name={`${part}_detail`}
                label={`${name}: which part is open, or why it does not apply`}
                rows={3}
                defaultValue={p?.detail}
              />
            </fieldset>
          );
        })}
      </StudioForm>
    </SolutionFrame>
  );
}
