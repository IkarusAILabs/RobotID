import type { Metadata } from "next";
import Link from "next/link";
import { brand, EndorsementLockup } from "@platform/ui";
import { ABOUT_SECTIONS, INDEPENDENCE } from "../../components/marketplace/AboutTexts";
import { TrustPage, type TrustSection } from "../../components/TrustPage";
import { marketplaceOpen } from "../../lib/marketplace/open";
import { HOME_SAFETY_PATH, HOME_SAFETY_QUESTION } from "../../lib/readiness/home-question";

export const metadata: Metadata = { title: "About" };

/** Static with periodic regeneration, because the text depends on whether the marketplace is open. */
export const revalidate = 300;

const QUESTION: TrustSection = {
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
};

const NAME: TrustSection = {
  heading: "Name status",
  body: (
    <p>
      The name {brand.productName} is subject to trade-mark clearance. Until clearance
      there is no logo; the name is set in type.
    </p>
  ),
};

const CLOSED: readonly TrustSection[] = [
  QUESTION,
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
  NAME,
];

export default async function AboutPage() {
  const open = await marketplaceOpen();
  return (
    <>
      <TrustPage
        policy={open ? "aboutOpen" : "about"}
        title={`About ${brand.productName}`}
        intro={
          open ? (
            <p>
              {brand.productName} helps companies find robotics solutions and see what supports the claims about them. It is for adults,
              and is {brand.endorsement}. The name is about {brand.productNameMeaning}.
            </p>
          ) : (
            <p>
              {brand.productName} is {brand.productDescriptor} for adults, {brand.endorsement}. The
              name is about {brand.productNameMeaning}.
            </p>
          )
        }
        sections={open ? [...ABOUT_SECTIONS, QUESTION, INDEPENDENCE, NAME] : CLOSED}
      />
      <EndorsementLockup />
    </>
  );
}
