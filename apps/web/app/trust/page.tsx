import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { AssuranceLabel } from "../../components/marketplace/ClaimParts";
import { WorkspaceUnavailable } from "../../components/marketplace/WorkspaceChrome";
import { card, notice } from "../../components/ui-classes";
import { formatDay } from "../../lib/learning/academy";
import { LABELS, parseFrameworks } from "../../lib/marketplace/assurance";
import { isOpenNow } from "../../lib/marketplace/open";
import { loadListings } from "../../lib/marketplace/session";
import { pageMetadata } from "../../lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const title = "What our labels mean";
  if (!(await isOpenNow())) return { title, robots: { index: false, follow: false } };
  return pageMetadata({
    title,
    description: "How far we have checked what companies state about standards and cybersecurity, and where our checks end.",
    path: "/trust",
    siteName: brand.productName,
  });
}

const KINDS: Record<string, string> = { standard: "Standard", law: "Law", marking: "Marking" };
const ABOUT: Record<string, string> = {
  product: "About a product",
  organisation: "About an organisation, never a product",
  either: "Parts of it are about a product, others about an organisation",
};

/** /trust: what the labels beside a company's statements mean, how we reach them, and where they end. */
export default async function TrustPage() {
  const ctx = await loadListings("/trust", (db) => db.rpc("marketplace_frameworks"));
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="What our labels mean" />;
  const frameworks = parseFrameworks(ctx.data);
  return (
    <div className="max-w-prose">
      <p className="mb-4">
        <Link href="/solutions">All solutions</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">What our labels mean</h1>
      <p className={notice} data-testid="trust-limits">
        <strong>{brand.productName} does not test, certify or approve robots.</strong> A label says how far we have checked a document for
        one statement. It does not say that a product is safe, secure or lawful, or that it suits you.
      </p>

      <h2 className="mb-3 mt-8 text-2xl font-semibold">The labels</h2>
      <dl className="grid gap-4" data-testid="trust-labels">
        {Object.entries(LABELS).map(([code, l]) => (
          <div key={code} className={card}>
            <dt className="mb-1">
              <AssuranceLabel label={code} />
            </dt>
            <dd className="m-0">{l.means}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mb-3 mt-10 text-2xl font-semibold">How we reach them</h2>
      <ul className="grid list-disc gap-2 pl-5">
        <li>A company states something about one version of a product and can give us documents for it. We do not publish the files.</li>
        <li>
          A reviewer of ours reads the document and confirms that it is what it says, that it is complete, that its dates are right,
          and that it covers what the company states. Nobody reviews a document of a company they belong to.
        </li>
        <li>“Independently assessed” needs a second reviewer who says the same.</li>
        <li>A check counts for exactly that statement, product version and document. When one of them changes, it starts again.</li>
        <li>
          A check holds for a year, or until the document expires. With two reviewers, the year starts with the first. The label is worked out each time somebody opens the page, so an
          expired document cannot look current.
        </li>
        <li>When a statement has several documents, its label comes from the best one that is still current.</li>
        <li>Companies cannot pay for a label, or for a quicker or kinder review.</li>
      </ul>

      <h2 className="mb-3 mt-10 text-2xl font-semibold">What we do not do</h2>
      <ul className="grid list-disc gap-2 pl-5">
        <li>We do not test products, and we do not inspect companies.</li>
        <li>
          We give no score. Products and uses differ too much, and a number would hide what is missing. Read what is stated, and what
          is not.
        </li>
        <li>Price, delivery time, production capacity and openness have no label. They are what the company says, and nobody has checked them.</li>
        <li>We do not ask the issuer of every document whether it is genuine. A careful forgery could get past us.</li>
        <li>We do not decide which standards or laws apply to your use. Ask the company, and an adviser of your own.</li>
      </ul>
      <p className="mt-4">
        If you think that a statement or document is wrong, open the listing and choose “Report this listing”.
      </p>

      <h2 className="mb-3 mt-10 text-2xl font-semibold">Standards and laws that companies choose from</h2>
      <p className="mb-4">
        Most of these do not apply to most robots. That one is listed here, or is missing from a product, says nothing about the
        product. Companies can name others. The descriptions are ours and do not replace the text.
      </p>
      {!frameworks ? (
        <p role="alert">The list could not be loaded. Reload the page to try again.</p>
      ) : (
        <ul className="grid gap-4" data-testid="trust-frameworks">
          {frameworks.map((f) => (
            <li key={f.code} className={card}>
              <h3 className="text-lg font-semibold">{f.name}</h3>
              {f.title !== f.name ? <p className="text-sm text-ink-secondary">{f.title}</p> : null}
              <p className="my-2">{f.about}</p>
              <p className="text-sm">
                {KINDS[f.kind] ?? "Standard"}. {ABOUT[f.appliesTo] ?? ""}. {f.edition ? `${f.edition}. ` : ""}
                {f.replacedOn ? `From ${formatDay(f.replacedOn)}, ${f.replacedBy} takes its place. ` : ""}
                Our entry is from {formatDay(f.checkedOn)}.{" "}
                {f.url.startsWith("https://") ? (
                  <a href={f.url} rel="noopener noreferrer">
                    Official page of {f.name}
                  </a>
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
