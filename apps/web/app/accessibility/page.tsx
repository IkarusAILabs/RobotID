import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";

export const metadata: Metadata = { title: "Accessibility statement" };

export default function AccessibilityPage() {
  return (
    <TrustPage
      policy="accessibility"
      title="Accessibility statement"
      intro={
        <p>
          {brand.productName} aims to meet WCAG 2.2 level AA, plus success criterion 2.3.3
          (animation from interactions).
        </p>
      }
      sections={[
        {
          heading: "Conformance status",
          body: (
            <p>
              The site has not yet been audited. Automated accessibility checks run on every
              change, but automated checks find only some problems. A full conformance statement
              will be published after an audit.
            </p>
          ),
        },
        {
          heading: "Known issues",
          body: <p>None recorded yet. Because no audit has been done, that does not mean there are none.</p>,
        },
        {
          heading: "Contact",
          body: (
            <p>
              If something on the site is hard or impossible for you to use, tell us with{" "}
              <Link href="/corrections/report">the report form</Link> and choose &ldquo;Something else on the
              site&rdquo;. You do not need an account. We cannot reply through that form yet.
            </p>
          ),
        },
      ]}
    />
  );
}
