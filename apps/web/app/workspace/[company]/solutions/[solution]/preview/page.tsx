import type { Metadata } from "next";
import { SolutionFrame } from "../../../../../../components/marketplace/SolutionFrame";
import { SolutionView } from "../../../../../../components/marketplace/SolutionView";
import { WorkspaceUnavailable } from "../../../../../../components/marketplace/WorkspaceChrome";
import { imageLinks, requireSolution } from "../../../../../../lib/marketplace/session";

export const metadata: Metadata = { title: "Read the solution through", robots: { index: false, follow: false } };

/** /workspace/[company]/solutions/[solution]/preview: the whole draft as text, gaps included. */
export default async function PreviewPage({ params }: { params: Promise<{ company: string; solution: string }> }) {
  const ctx = await requireSolution(params, "preview");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Solution" />;
  const { solution: s } = ctx;
  const links = await imageLinks(ctx.supabase, s.document.images.map((i) => i.path));
  return (
    <SolutionFrame ctx={ctx} page="preview" title="Read it through">
      <p className="mb-6 max-w-prose">
        This is everything you have entered, with what is missing marked as missing.
      </p>
      <SolutionView
        document={s.document}
        topics={s.options.filter((o) => o.kind === "capability")}
        securityTopics={s.options.filter((o) => o.kind === "security")}
        assurance={s.assurance}
        commercial={s.commercial}
        links={links}
      />
    </SolutionFrame>
  );
}
