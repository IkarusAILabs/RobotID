import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { WorkspaceUnavailable } from "../../../components/marketplace/WorkspaceChrome";
import { primaryButton } from "../../../components/ui-classes";
import { isOpenNow } from "../../../lib/marketplace/open";
import { loadListings } from "../../../lib/marketplace/session";
import { pageMetadata } from "../../../lib/seo/site";

const TITLE = "List your robotics solution";

export async function generateMetadata(): Promise<Metadata> {
  if (!(await isOpenNow())) return { title: TITLE, robots: { index: false, follow: false } };
  return pageMetadata({
    title: TITLE,
    description: "How a company lists a robotics solution: what to prepare, what we check, and what buyers see.",
    path: "/solutions/for-developers",
    siteName: brand.productName,
  });
}

/** /solutions/for-developers: what listing a solution takes. */
export default async function ForDevelopersPage() {
  // No listing is needed. Whoever may not read listings gets no page here either.
  const ctx = await loadListings("/solutions/for-developers", (db) => db.rpc("marketplace_listing", { p_slug: "-" }));
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title={TITLE} />;
  return (
    <div className="max-w-prose">
      <h1 className="mb-4 text-3xl font-semibold">{TITLE}</h1>
      <p className="mb-6">
        For companies that build or supply robots. Buyers search by the problem they have, compare up to three solutions, and write to
        you.
      </p>

      <h2 className="mb-3 text-2xl font-semibold">How it works</h2>
      <ol className="mb-8 grid list-decimal gap-2 pl-5">
        <li>Sign in and set up your company. You can add colleagues, each with their own rights.</li>
        <li>Describe the solution: the problem, how it works, what it can do, what it cannot do, and how far developed it is.</li>
        <li>Add price, delivery time and production capacity. Each shows its date, and you can change it at any time.</li>
        <li>State which standards apply and how you handle cybersecurity. You can give us documents for it. We do not publish the files.</li>
        <li>Send it to us. A moderator looks your company up in a register and checks that the listing is complete and understandable.</li>
      </ol>

      <h2 className="mb-3 text-2xl font-semibold">What to expect</h2>
      <ul className="mb-8 grid list-disc gap-2 pl-5">
        <li>What you leave out is shown as not provided. You can also say that you do not disclose something.</li>
        <li>A published version does not change. When you change the description, a moderator checks the new version first.</li>
        <li>
          We do not test, certify or approve products, and you cannot buy a label or a better place. <Link href="/trust">What the labels mean</Link>
        </li>
        <li>Buyers write to you through a form. You reply from your own email. We take no part in what you agree, and handle no money.</li>
        <li>You can withdraw a listing at any time, and object if we refuse or remove one.</li>
      </ul>

      <p>
        <Link href="/workspace" className={primaryButton}>
          Open the company workspace
        </Link>
      </p>
    </div>
  );
}
