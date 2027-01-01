import type { Metadata } from "next";
import Link from "next/link";
import { brand, EndorsementLockup } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";
import { HOME_SAFETY_PATH, HOME_SAFETY_QUESTION } from "../../lib/readiness/home-question";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <>
      <TrustPage
        policy="about"
        title={`About ${brand.productName}`}
        intro={
          <p>
            {brand.productName} is {brand.productDescriptor} for adults, {brand.endorsement}. The
            name is about {brand.productNameMeaning}.
          </p>
        }
        sections={[
          {
            heading: "The question we start from",
            body: (
              <>
                <p className="text-xl font-semibold">{HOME_SAFETY_QUESTION}</p>
                <p>
                  {brand.productName} is part of the {brand.missionName} mission of {brand.endorserName}. We want people to
                  be able to answer that question with evidence, so we show what is documented about each robot, who says
                  it, and what is still unknown. <Link href={HOME_SAFETY_PATH}>Start with five things to check</Link>.
                </p>
              </>
            ),
          },
          {
            heading: "Where the project is now",
            body: (
              <>
                <p>
                  Our purpose is {brand.purpose}. Robot profiles are published and still growing. The Readiness Academy,
                  with its learning paths and case studies, is supporting content. Accounts are not open to everyone yet.
                </p>
                <p>
                  We are also building a way for robotics companies to present their solutions and for customers to contact
                  them. It is not open yet. The robot profiles are not company listings: our editors wrote them from public
                  sources, and a profile does not mean that the maker takes part.
                </p>
                <p>
                  We do not test or certify robots. A profile is not a safety guarantee or a recommendation, and nothing is
                  sold here.
                </p>
              </>
            ),
          },
          {
            id: "independence",
            heading: "Editorial lead, funding and independence",
            body: (
              <>
                <p>
                  {brand.productName} is an independent educational publication operated by {brand.operatorName} We are
                  not affiliated with, endorsed by or authorised by the manufacturers whose robots are featured, unless
                  expressly stated. Company and product names are used for identification and editorial reference.
                </p>
                <p>
                  The named editorial lead, the funding disclosure and the sponsorship policy are not final, so they are
                  not here yet.
                </p>
              </>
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
