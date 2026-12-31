import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { Explorer } from "../../components/explore/Explorer";
import { EXPLORER_MODELS } from "../../lib/explore/models";
import { pageMetadata } from "../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Explore robots in 3D",
  description:
    "Rotate, zoom and inspect illustrative robots: from humanoids, robot arms and drones to a planetary rover, an underwater vehicle and an in-body capsule. Open each part to learn what it does and how to judge the claims made about it.",
  path: "/explore",
  siteName: brand.productName,
});

/** The 3D explorer (immersive_redesign.md §3; design_system.md §5.13). Static page, client viewer. */
export default function ExplorePage() {
  return (
    <div>
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="ds-eyebrow">Explore</p>
          <h1 className="ds-title">See how robots are built</h1>
          <p className="ds-lede">
            Turn the model, open a part, and learn what each system does, then how to judge what
            makers say about it. These are illustrative models drawn for {brand.productName}, not
            real products.
          </p>
        </div>
      </header>
      <Explorer models={EXPLORER_MODELS} />
      <section aria-labelledby="next-title" className="mt-12 grid gap-4 md:grid-cols-2">
        <h2 id="next-title" className="ds-sr-only">
          What next
        </h2>
        <article className="ds-card">
          <h3 className="ds-card__title">
            <Link className="ds-card__link" href="/universe">
              Meet real robots
            </Link>
          </h3>
          <p className="ds-card__body">
            Published profiles show what a specific robot can verifiably do, claim by claim, with
            sources.
          </p>
        </article>
        <article className="ds-card ds-card--amber">
          <h3 className="ds-card__title">
            <Link className="ds-card__link" href="/ready/demo-or-deployment">
              Test your judgement
            </Link>
          </h3>
          <p className="ds-card__body">
            Practise telling a demonstration from a pilot from real, everyday use.
          </p>
        </article>
      </section>
    </div>
  );
}
