import type { Metadata } from "next";
import { brand } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <TrustPage
      title="Terms"
      intro={<p>The terms for using {brand.productName}. Accounts are for adults only (18+).</p>}
      sections={[
        {
          heading: "Who can have an account",
          body: <p>Accounts are for adults aged 18 and over.</p>,
        },
        {
          heading: "Acceptable use",
          body: <p>The acceptable-use rules will be published here before accounts open.</p>,
        },
        {
          heading: "What this service is not",
          body: (
            <p>
              Completing learning paths does not give a professional qualification. Content is for
              learning and is not professional advice.
            </p>
          ),
        },
      ]}
    />
  );
}
