import type { Metadata } from "next";
import Link from "next/link";
import { TrustPage } from "../../components/TrustPage";

export const metadata: Metadata = { title: "Content and information-hazard policy" };

export default function ContentPolicyPage() {
  return (
    <TrustPage
      policy="contentPolicy"
      title="Content and information-hazard policy"
      intro={<p>What we will and will not publish, and how sensitive material is reviewed.</p>}
      sections={[
        {
          heading: "Military and security systems",
          body: (
            <p>
              Military and security systems are described only at policy level: who authorises
              their use, how they are governed and what the law says. They are shown in text and
              2D only.
            </p>
          ),
        },
        {
          id: "readiness",
          heading: "Be ready: protective content only",
          body: (
            <>
              <p>
                Our readiness pages help you protect yourself, your household and your rights. They never
                explain how to disable, jam, capture, hack or attack a robot, drone or device, even for
                self-defence. They point you to the proper authorities instead.
              </p>
              <p>
                War and security are covered at awareness level only, with links to official
                civil-protection guidance. We never score or rank people, jobs or employers, and we use
                urgent wording only when the evidence supports it.
              </p>
              <p>
                Legal and rights information says which country it applies to (the UK first) and links to
                the official source. Nothing here is legal, financial or careers advice for your situation.
              </p>
            </>
          ),
        },
        {
          heading: "Fiction and AI-generated imagery",
          body: (
            <p>
              Speculative concepts are fictional and are always labelled as such. AI-generated
              illustrations are labelled wherever they appear.
            </p>
          ),
        },
        {
          heading: "Review before publication",
          body: (
            <p>
              Nothing is published without human approval. Sensitive material needs a second
              approver. How a profile is checked is explained under{" "}
              <Link href="/methods">methods and evidence standards</Link>.
            </p>
          ),
        },
      ]}
    />
  );
}
