import Link from "next/link";
import type { ReactNode } from "react";
import type { SolutionContext } from "../../lib/marketplace/session";
import { GAPS } from "../../lib/marketplace/solutions";
import { notice } from "../ui-classes";
import { WorkspaceChrome } from "./WorkspaceChrome";

const PAGES = [
  { page: "", label: "Details" },
  { page: "capabilities", label: "Capabilities" },
  { page: "specifications", label: "Specifications" },
  { page: "standards", label: "Standards" },
  { page: "security", label: "Cybersecurity" },
  { page: "openness", label: "Openness" },
  { page: "commercial", label: "Price and terms" },
  { page: "images", label: "Images" },
  { page: "preview", label: "Read it through" },
  { page: "publish", label: "Publish" },
] as const;
export type SolutionPage = (typeof PAGES)[number]["page"];

/** What every form about a solution sends: which one, and the version of it that was on screen. */
export function SolutionTarget({ company, solution, revision }: { company: string; solution: string; revision: number }) {
  return (
    <>
      <input type="hidden" name="company" value={company} />
      <input type="hidden" name="solution" value={solution} />
      <input type="hidden" name="revision" value={revision} />
    </>
  );
}

/** The frame of one solution: its pages, what happened, and what is still missing. */
export function SolutionFrame({
  ctx,
  page,
  title,
  done,
  children,
}: {
  ctx: Extract<SolutionContext, { kind: "ok" }>;
  page: SolutionPage;
  title: string;
  /** What the last action did, in words. */
  done?: string | undefined;
  children: ReactNode;
}) {
  const { solution, company } = ctx;
  const base = `/workspace/${company.id}/solutions/${solution.id}`;
  const href = (p: string) => (p ? `${base}/${p}` : base);
  return (
    <WorkspaceChrome email={ctx.email} companies={ctx.companies} company={company} page="solutions">
      <h1 className="mb-2 break-words text-3xl font-semibold">{solution.document.texts.name}</h1>
      <p className="mb-4 max-w-prose text-ink-secondary">
        A draft that only members of {company.name} can see. What is published is a copy, which we check first.
        {page === "commercial" ? " Price, delivery time and production capacity are the exception: see below." : null}
      </p>
      <nav aria-label="This solution" className="mb-6">
        <ul className="flex flex-wrap gap-4">
          {PAGES.map((p) => (
            <li key={p.page}>
              <Link href={href(p.page)} aria-current={p.page === page ? "page" : undefined}>
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {done ? (
        <p role="status" className={notice} data-testid="solution-done">
          {done}
        </p>
      ) : null}
      <section aria-labelledby="gaps-title" className={notice} data-testid="solution-gaps">
        <h2 id="gaps-title" className="mb-1 font-semibold">
          {solution.gaps.length === 0 ? "Nothing required is missing" : "Still missing"}
        </h2>
        {solution.gaps.length === 0 ? (
          <p>Check that all of it is true and up to date.</p>
        ) : (
          <ul className="list-disc pl-5">
            {solution.gaps.map((g) => {
              const gap = GAPS[g];
              return <li key={g}>{gap ? <Link href={href(gap.page)}>{gap.label}</Link> : g}</li>;
            })}
          </ul>
        )}
      </section>
      <h2 className="mb-4 text-2xl font-semibold">{title}</h2>
      {children}
    </WorkspaceChrome>
  );
}
