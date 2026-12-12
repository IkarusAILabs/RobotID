import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { loadPublishedProfiles } from "../../lib/published-profiles";
import { pageMetadata } from "../../lib/seo/site";
import { BAND_TEXT, BANDS, bandCounts } from "../../lib/readiness/bands";

export const metadata: Metadata = pageMetadata({
  title: "Be ready",
  description:
    "Get ready for what robots and physical AI bring to your work, your home and your safety: what is deployed today, what is only demonstrated, and what you can do.",
  path: "/ready",
  siteName: brand.productName,
});

/** Static with periodic regeneration; publishing a profile also revalidates this path. */
export const revalidate = 300;

const AREAS = [
  {
    id: "work",
    title: "Work and career",
    question: "Is my work about to change?",
    body: "Which kinds of task robots and physical AI are already deployed for, which are piloted and which are only demonstrated, with sources and dates. How to tell a demo from a deployment, which skills complement machines, and how to plan a move.",
    available: true,
  },
  {
    id: "home",
    title: "Home and personal safety",
    question: "Could a robot, drone or device be used against me?",
    body: "How home robots, drones and connected devices can be misused, from surveillance and stalking to hacking. How to secure your own devices, document misuse and report it, and what your rights are.",
    available: false,
  },
  {
    id: "security",
    title: "Conflict and security",
    question: "What do robots mean for war and for my safety?",
    body: "What military and security robots verifiably do and who controls them, the law and treaties that apply, how robot footage is used to mislead, and where official civil-protection guidance is.",
    available: false,
  },
] as const;

/** RDY-01 Be ready hub (decision_log.md #DL171). */
export default async function ReadyPage() {
  const loaded = await loadPublishedProfiles();
  const counts = loaded.kind === "ok" ? bandCounts(loaded.profiles) : null;
  const total = counts ? BANDS.reduce((n, b) => n + counts[b], 0) : 0;

  return (
    <div className="space-y-10">
      <section aria-labelledby="ready-title" className="max-w-prose">
        <h1 id="ready-title" className="mb-3 text-4xl font-semibold">
          Be ready
        </h1>
        <p className="mb-3 text-xl">{brand.tagline}</p>
        <p className="mb-3 text-lg text-ink-secondary">
          Robots and physical AI are already changing work, homes and conflicts. Being ready starts
          with knowing what is real today, then knowing what you can do about it.
        </p>
      </section>

      {counts && total > 0 ? (
        <section aria-labelledby="today-title" className="max-w-prose rounded-lg border border-subtle bg-surface p-5" data-testid="ready-today">
          <h2 id="today-title" className="mb-2 text-2xl font-semibold">
            How close is it?
          </h2>
          <p className="mb-3">
            Of the {total} {total === 1 ? "robot" : "robots"} we have published so far:
          </p>
          <ul className="mb-3 list-disc space-y-1 pl-6">
            {BANDS.map((b) => (
              <li key={b}>
                <strong>{counts[b]}</strong> {BAND_TEXT[b].name.toLowerCase()}: {BAND_TEXT[b].meaning.toLowerCase()}
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-secondary">
            Each robot&apos;s status was evidenced by one editor and checked by another.{" "}
            <Link href="/universe">See the robots</Link>.
          </p>
        </section>
      ) : null}

      <section aria-labelledby="dod-title" className="max-w-prose rounded-lg border-2 border-subtle p-5" data-testid="ready-dod">
        <h2 id="dod-title" className="mb-2 text-2xl font-semibold">
          Try it: Demo or deployment?
        </h2>
        <p className="mb-3">
          Robot videos look convincing. Practise telling a demonstration from real use, then see
          the evidence for each robot.
        </p>
        <Link href="/ready/demo-or-deployment" className="font-semibold">
          Start Demo or deployment?
        </Link>
      </section>

      <section aria-labelledby="areas-title">
        <h2 id="areas-title" className="mb-3 text-2xl font-semibold">
          Three areas of readiness
        </h2>
        <ul className="grid gap-4 md:grid-cols-3" data-testid="ready-areas">
          {AREAS.map((area) => (
            <li key={area.id} id={area.id} className="rounded-lg border border-subtle bg-surface p-5">
              <h3 className="mb-1 text-xl font-semibold">{area.title}</h3>
              <p className="mb-2 font-medium">{area.question}</p>
              <p className="mb-3 text-ink-secondary">{area.body}</p>
              <p className="text-sm">
                {area.available ? (
                  <>
                    <Link href="/ready/work" className="font-semibold">
                      See kinds of work
                    </Link>
                    , take the <Link href="/ready/work/path">five-lesson learning path</Link>, practise with{" "}
                    <Link href="/ready/cases">readiness cases</Link> and try{" "}
                    <Link href="/ready/demo-or-deployment">Demo or deployment?</Link>.
                  </>
                ) : (
                  <>
                    <Link href="/ready/members" className="font-semibold">
                      Early access for signed-in readers
                    </Link>
                    , while the reviews are finished.
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="never-title" className="max-w-prose">
        <h2 id="never-title" className="mb-2 text-2xl font-semibold">
          What being ready means here
        </h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>Understanding what is real, protecting yourself, and knowing what to do and whom to call.</li>
          <li>No threat ratings, no robot rankings and no risk scores for people or jobs.</li>
          <li>
            No instructions for disabling, jamming or attacking robots or drones. In many countries,
            including the UK, interfering with them can be a crime.
          </li>
        </ul>
      </section>
    </div>
  );
}
