import type { Metadata } from "next";
import Link from "next/link";
import { MyReports } from "../../components/marketplace/ReportParts";
import { WorkspaceUnavailable } from "../../components/marketplace/WorkspaceChrome";
import { card, notice } from "../../components/ui-classes";
import { countryName } from "../../lib/marketplace/countries";
import { parseListings } from "../../lib/marketplace/listings";
import { loadListings, loadMyReports } from "../../lib/marketplace/session";
import { STAGE_LABELS } from "../../lib/marketplace/solutions";

export const metadata: Metadata = { title: "Robotics solutions", robots: { index: false, follow: false } };

/** /solutions: what is published. Until the marketplace opens, companies we invited and our staff read it. */
export default async function ListingsPage() {
  const ctx = await loadListings("/solutions", (db) => db.rpc("marketplace_listings"));
  const listings = ctx.kind === "ok" ? parseListings(ctx.data) : null;
  if (ctx.kind !== "ok" || !listings) {
    return <WorkspaceUnavailable kind={ctx.kind === "not_configured" ? "not_configured" : "failed"} title="Robotics solutions" />;
  }
  const reports = await loadMyReports(ctx.supabase);
  return (
    <div>
      <h1 className="mb-2 text-3xl font-semibold">Robotics solutions</h1>
      <p className={`${notice} max-w-prose`} data-testid="preview-notice">
        This is a preview for the companies we have invited. It is not open to the public yet.
      </p>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Companies describe their solutions themselves. We look each company up in a register and check that the
        required parts are filled in and that the text is understandable. We do not test the products. In alphabetical order.
      </p>
      {listings.length === 0 ? <p>None yet.</p> : null}
      <ul className="grid gap-4 md:grid-cols-2" data-testid="listings">
        {listings.map((l) => (
          <li key={l.slug} className={card}>
            <h2 className="break-words text-xl font-semibold">
              <Link href={`/solutions/${l.slug}`}>{l.name}</Link>
            </h2>
            <p className="mb-2 text-sm text-ink-secondary">
              {l.company}
              {l.countryCode ? `, ${countryName(l.countryCode)}` : ""}
            </p>
            <p className="mb-2">{l.summary}</p>
            <p className="text-sm">{l.stage ? STAGE_LABELS[l.stage] : "Development stage not provided"}</p>
          </li>
        ))}
      </ul>
      {reports.length > 0 ? <MyReports reports={reports} /> : null}
    </div>
  );
}
