import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { TrustPage } from "../../components/TrustPage";
import { loadLiveModels } from "../../lib/models/published";
import { licenceAnchor } from "../../lib/models/records";

export const metadata: Metadata = { title: "Licences and attributions" };

/** Static with periodic regeneration; publishing a model also revalidates this path. */
export const revalidate = 300;

export default async function LicencesPage() {
  const models = await loadLiveModels();
  return (
    <TrustPage
      policy="licences"
      title="Licences and attributions"
      intro={<p>Licences for images, 3D models and open-source software used on this site.</p>}
      sections={[
        {
          heading: "3D models of robots",
          body:
            models.length === 0 ? (
              <p>No licensed 3D models are published yet, so there are no attributions to list.</p>
            ) : (
              <>
                <p>
                  Each model below is published under its own open licence, which grants no right to the maker&rsquo;s
                  names or logos. We converted each one for the web; what we changed is listed with it.
                </p>
                <ul className="grid gap-6" data-testid="model-licences">
                  {models.map((m) => (
                    <li key={m.slug} id={licenceAnchor(m.slug)}>
                      <h3 className="text-lg font-semibold">
                        <Link href={`/universe/${m.slug}`}>{m.name}</Link>
                      </h3>
                      <p>
                        Model by {m.attribution}
                        {m.rights_holder ? ` (copyright ${m.rights_holder})` : ""}, licensed {m.spdx_id}.
                      </p>
                      <p className="break-words text-sm">
                        Source: {m.source_repo}, version {m.pinned_version}
                      </p>
                      <p className="text-sm">Changes we made: {m.statement_of_changes}</p>
                      {m.notice_text ? (
                        <details className="mt-1">
                          <summary>Notice</summary>
                          <pre className="whitespace-pre-wrap text-sm">{m.notice_text}</pre>
                        </details>
                      ) : null}
                      <details className="mt-1">
                        <summary>Full licence text</summary>
                        <pre className="whitespace-pre-wrap text-sm">{m.licence_text}</pre>
                      </details>
                    </li>
                  ))}
                </ul>
              </>
            ),
        },
        {
          heading: "Open-source software",
          body: (
            <p>
              See the <Link href="/licences/open-source">open-source software this site is built with</Link>, with every
              licence and notice.
            </p>
          ),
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
