import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { CorrectionsList } from "../../components/CorrectionsList";
import { TrustPage } from "../../components/TrustPage";
import { loadCorrections } from "../../lib/corrections";
import { pageMetadata } from "../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Corrections log and report an error",
  description: "A public, dated log of every correction and withdrawal of a published robot profile.",
  path: "/corrections",
  siteName: brand.productName,
});

/** Static with periodic regeneration; publishing and withdrawing also revalidate this path. */
export const revalidate = 300;

export default async function CorrectionsPage() {
  const log = await loadCorrections();
  const entries = log.kind === "ok" ? log.entries : [];
  return (
    <TrustPage
      policy="corrections"
      title="Corrections log and report an error"
      intro={<p>A public, dated log of corrections, and a way to tell us about an error.</p>}
      sections={[
        {
          id: "log",
          heading: "Corrections log",
          body: (
            <>
              <p>
                Published versions are never edited in place. When a published profile was wrong, editors
                publish a corrected version and the correction is listed here. When a profile should not have
                been published at all, it is withdrawn and the reason is listed here. The{" "}
                <Link href="/observatory">Observatory</Link> shows what changed each month.
              </p>
              {log.kind === "error" ? (
                <p data-testid="corrections-error">The log could not be loaded just now. Please try again later.</p>
              ) : entries.length === 0 ? (
                <p data-testid="corrections-empty">No corrections or withdrawals yet.</p>
              ) : (
                <CorrectionsList entries={entries} />
              )}
            </>
          ),
        },
        {
          id: "report",
          heading: "Report an error",
          body: (
            <>
              <p>
                Seen something wrong? Reports go to our editors only and are never shown publicly. We
                don&apos;t ask for your name or email.
              </p>
              <p>
                <Link href="/corrections/report" className="font-semibold" data-testid="report-link">
                  Report an error
                </Link>
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
