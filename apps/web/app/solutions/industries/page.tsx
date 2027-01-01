import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { WorkspaceUnavailable } from "../../../components/marketplace/WorkspaceChrome";
import { parseFound } from "../../../lib/marketplace/search";
import { industriesWithListings } from "../../../lib/marketplace/seo";
import { isOpenNow } from "../../../lib/marketplace/open";
import { loadListings } from "../../../lib/marketplace/session";
import { pageMetadata } from "../../../lib/seo/site";

const TITLE = "Robotics by industry";

export async function generateMetadata(): Promise<Metadata> {
  if (!(await isOpenNow())) return { title: TITLE, robots: { index: false, follow: false } };
  return pageMetadata({
    title: TITLE,
    description: "Robotics solutions for your industry, as the companies that offer them describe them.",
    path: "/solutions/industries",
    siteName: brand.productName,
  });
}

/** /solutions/industries: the industries that published listings name. */
export default async function IndustriesPage() {
  const ctx = await loadListings("/solutions/industries", (db) => db.rpc("search_solutions", { p_query: "", p_filters: {}, p_page: 1 }));
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title={TITLE} />;
  const found = parseFound(ctx.data);
  if (!found) return <WorkspaceUnavailable kind="failed" title={TITLE} />;
  const industries = industriesWithListings(found.choices);
  return (
    <div className="max-w-prose">
      <p className="mb-4">
        <Link href="/solutions">All solutions</Link>
      </p>
      <h1 className="mb-2 text-3xl font-semibold">{TITLE}</h1>
      <p className="mb-6 text-ink-secondary">The companies say which industries their solution is for. An industry without a solution is not shown.</p>
      {industries.length === 0 ? <p>None yet.</p> : null}
      <ul className="grid gap-3" data-testid="industries">
        {industries.map((c) => (
          <li key={c.code}>
            <Link href={`/solutions/industries/${c.code}`}>{c.name}</Link> ({c.listings})
          </li>
        ))}
      </ul>
    </div>
  );
}
