import type { Metadata } from "next";
import { brand } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";

export const metadata: Metadata = { title: "Licences and attributions" };

export default function LicencesPage() {
  return (
    <TrustPage
      title="Licences and attributions"
      intro={<p>Licences for images, 3D models and open-source software used on this site.</p>}
      sections={[
        {
          heading: "Content licences",
          body: (
            <p>
              No images or 3D models are published yet, so there are no attributions to list.
            </p>
          ),
        },
        {
          heading: "Open-source software",
          body: <p>A list of open-source notices will be generated and published here.</p>,
        },
        {
          heading: "Trade marks and affiliation",
          body: (
            <p>
              {brand.productName} is not affiliated with or endorsed by the manufacturers profiled.
              Product names belong to their owners.
            </p>
          ),
        },
      ]}
    />
  );
}
