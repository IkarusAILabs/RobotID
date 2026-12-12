import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { pageMetadata } from "../../../lib/seo/site";
import { DemoOrDeployment } from "../../../components/ready/DemoOrDeployment";
import { loadPublishedProfiles } from "../../../lib/published-profiles";
import { BAND_TEXT, BANDS, buildExerciseItems } from "../../../lib/readiness/bands";

export const metadata: Metadata = pageMetadata({
  title: "Demo or deployment?",
  description:
    "A robot on stage is not a robot at work. Practise telling demonstrations from real deployments, then see the reviewed evidence for each robot.",
  path: "/ready/demo-or-deployment",
  siteName: brand.productName,
});

/** Static with periodic regeneration; publishing a profile also revalidates this path. */
export const revalidate = 300;

/** RDY-04 / CSC-02 / HOME-01: practise telling a demonstration from real use. */
export default async function DemoOrDeploymentPage() {
  const loaded = await loadPublishedProfiles();
  const items = loaded.kind === "ok" ? buildExerciseItems(loaded.profiles) : [];

  return (
    <div className="space-y-8">
      <p className="text-sm">
        <Link href="/ready">Be ready</Link>
      </p>
      <section aria-labelledby="dod-title" className="max-w-prose">
        <h1 id="dod-title" className="mb-3 text-4xl font-semibold">
          Demo or deployment?
        </h1>
        <p className="mb-3 text-lg">
          A robot shown on stage or in a video is not the same as a robot at work. Some showcase
          demonstrations have been partly remote-controlled. Before deciding how close a change is,
          ask how far each robot has really got.
        </p>
        <p className="text-ink-secondary">
          Choose an answer for each robot, then see the reviewed evidence. Your answers are not
          saved or scored.
        </p>
      </section>

      {items.length > 0 ? (
        <DemoOrDeployment items={items} />
      ) : (
        <section aria-labelledby="dod-empty" className="max-w-prose rounded-lg border border-subtle bg-surface p-5" data-testid="dod-empty">
          <h2 id="dod-empty" className="mb-2 text-xl font-semibold">
            No robots to try yet
          </h2>
          <p>
            {loaded.kind === "error"
              ? "We couldn't load the robots. Please try again later."
              : "Robots appear here once their profiles have been reviewed and published."}
          </p>
        </section>
      )}

      <section aria-labelledby="bands-title" className="max-w-prose">
        <h2 id="bands-title" className="mb-2 text-2xl font-semibold">
          What the three answers mean
        </h2>
        <dl className="space-y-2">
          {BANDS.map((b) => (
            <div key={b}>
              <dt className="font-semibold">{BAND_TEXT[b].name}</dt>
              <dd>{BAND_TEXT[b].meaning}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-ink-secondary">
          The answer comes from each robot&apos;s deployment status, evidenced by one editor and
          checked by another. It describes the robot, not any person or job.{" "}
          <Link href="/methods">How we label evidence</Link>.
        </p>
      </section>
    </div>
  );
}
