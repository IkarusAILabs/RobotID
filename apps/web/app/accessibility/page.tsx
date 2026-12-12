import type { Metadata } from "next";
import { brand } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";

export const metadata: Metadata = { title: "Accessibility statement" };

export default function AccessibilityPage() {
  return (
    <TrustPage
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
          body: <p>None recorded yet. This list will be kept up to date.</p>,
        },
        {
          heading: "Contact",
          body: (
            <p>
              A contact route for accessibility problems will be added here before launch.
            </p>
          ),
        },
      ]}
    />
  );
}
