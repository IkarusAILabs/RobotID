import type { Metadata } from "next";
import { brand, EndorsementLockup } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <>
      <TrustPage
        title={`About ${brand.productName}`}
        intro={
          <p>
            {brand.productName} is {brand.productDescriptor} for adults, {brand.endorsement}. The
            name is about {brand.productNameMeaning}.
          </p>
        }
        sections={[
          {
            heading: "Where the project is now",
            body: (
              <p>
                The project is in its early build stage. The first robot profiles are being
                reviewed for publication; the readiness pages, case studies and learning paths
                are not published yet. Its purpose is {brand.purpose}.
              </p>
            ),
          },
          {
            heading: "Editorial lead, funding and independence",
            body: (
              <p>
                The named editorial lead, the funding disclosure and the independence and
                sponsorship policy will be published here before launch. They are not yet
                final.
              </p>
            ),
          },
          {
            heading: "Name status",
            body: (
              <p>
                The name {brand.productName} is subject to trade-mark clearance. Until clearance
                there is no logo; the name is set in type.
              </p>
            ),
          },
        ]}
      />
      <EndorsementLockup />
    </>
  );
}
