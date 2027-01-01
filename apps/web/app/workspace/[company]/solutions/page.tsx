import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkspaceChrome, WorkspaceUnavailable } from "../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { TextField } from "../../../../components/studio/fields";
import { card, notice } from "../../../../components/ui-classes";
import { requireWorkspace } from "../../../../lib/marketplace/session";
import { parseSolutionList, STAGE_LABELS, type SolutionRow } from "../../../../lib/marketplace/solutions";
import { createSolution } from "./actions";

export const metadata: Metadata = { title: "Solutions", robots: { index: false, follow: false } };

const DONE: Record<string, string> = { created: "Added.", deleted: "The solution and its images are deleted." };

/** /workspace/[company]/solutions: every member lists and adds them. */
export default async function SolutionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { company: id } = await params;
  const query = await searchParams;
  const ctx = await requireWorkspace(`/workspace/${encodeURIComponent(id)}/solutions`);
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Solutions" />;
  const link = ctx.workspace.companies.find((c) => c.id === id && c.active);
  if (!link) notFound();
  let solutions: SolutionRow[] | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("company_solutions", { p_company_id: id });
    solutions = error ? null : parseSolutionList(data);
  } catch {
    solutions = null;
  }
  if (!solutions) return <WorkspaceUnavailable kind="failed" title="Solutions" />;
  const done = typeof query.done === "string" ? DONE[query.done] : undefined;

  return (
    <WorkspaceChrome email={ctx.email} companies={ctx.workspace.companies} company={link} page="solutions">
      <h1 className="mb-2 text-3xl font-semibold">Solutions</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Describe each robot, component or program your company offers. Only members of {link.name} can see these
        drafts. An admin or owner can submit one, and we publish a copy once we have checked it.
      </p>
      {done ? (
        <p role="status" className={notice} data-testid="solutions-done">
          {done}
        </p>
      ) : null}
      {solutions.length === 0 ? <p className="mb-6">None yet.</p> : null}
      <ul className="mb-10 grid max-w-prose gap-4" data-testid="solutions">
        {solutions.map((s) => (
          <li key={s.id} className={card}>
            <h2 className="break-words text-xl font-semibold">
              <Link href={`/workspace/${id}/solutions/${s.id}`}>{s.name}</Link>
            </h2>
            <p>{s.stage ? STAGE_LABELS[s.stage] : "Development stage not provided"}</p>
            <p className="text-sm text-ink-secondary">
              {s.gaps === 0 ? "Nothing required is missing" : s.gaps === 1 ? "1 thing still missing" : `${s.gaps} things still missing`}
            </p>
            <p className="text-sm" data-testid="listing-status">
              {[
                s.published ? "Published" : "Not published",
                ...(s.submitted ? ["a version is waiting to be checked"] : []),
                ...(s.answer ? ["we asked for changes or removed it: see “Publish”"] : []),
              ].join(" · ")}
            </p>
          </li>
        ))}
      </ul>
      <section aria-labelledby="new-title" className="max-w-prose">
        <h2 id="new-title" className="mb-2 text-2xl font-semibold">
          Add a solution
        </h2>
        <StudioForm action={createSolution} submitLabel="Add it" testId="new-solution">
          <input type="hidden" name="company" value={id} />
          <TextField id="name" name="name" label="Name of the solution" hint="You can change it later." required />
        </StudioForm>
      </section>
    </WorkspaceChrome>
  );
}
