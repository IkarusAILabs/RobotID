import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <TrustPage
      policy="terms"
      title="Terms"
      intro={<p>The terms for using {brand.productName}. Accounts are for adults only (18+).</p>}
      sections={[
        {
          heading: "Who can have an account",
          body: <p>Accounts are for adults aged 18 and over. We may open accounts by invitation only, or pause them.</p>,
        },
        {
          heading: "Acceptable use",
          body: (
            <p>
              The <Link href="/acceptable-use">acceptable-use rules</Link> apply to everyone who uses the site.
            </p>
          ),
        },
        {
          heading: "What this service is not",
          body: (
            <>
              <p>
                {brand.productName} badges and achievement levels recognise participation and performance in educational
                activities. They are not professional qualifications, accredited training or certification of operational
                competence.
              </p>
              <p>Content is for learning and is not professional advice.</p>
            </>
          ),
        },
      ]}
    />
  );
}
