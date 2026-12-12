import type { Metadata } from "next";
import Link from "next/link";
import { brand, EvidenceClassChip } from "@platform/ui";
import { propertyLabel } from "../../../lib/profile/properties";
import { loadPublishedProfiles } from "../../../lib/published-profiles";
import { BAND_TEXT, BANDS } from "../../../lib/readiness/bands";
import { summariseWork, type WorkGroupSummary } from "../../../lib/readiness/work";
import { pageMetadata } from "../../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Work and career",
  description:
    "Is my work about to change? See which kinds of work robots and physical AI are already deployed in, which are only piloted or demonstrated, with sources, and what you can do now.",
  path: "/ready/work",
  siteName: brand.productName,
});

/** Static with periodic regeneration; publishing a profile also revalidates this path. */
export const revalidate = 300;

function statusLine(g: WorkGroupSummary): string {
  if (!g.furthest) return "No evidence published yet.";
  const parts = BANDS.filter((b) => g.counts[b] > 0).map(
    (b) => `${g.counts[b]} ${g.counts[b] === 1 ? "robot" : "robots"} ${BAND_TEXT[b].name.toLowerCase()}`,
  );
  return `${parts.join(", ")}.`;
}

/** RDY-02 Work and career (decision_log.md #DL170, #DL173): kinds of work by evidence band. */
export default async function WorkPage() {
  const loaded = await loadPublishedProfiles();
  const groups = summariseWork(loaded.kind === "ok" ? loaded.profiles : []);
  const withEvidence = groups.filter((g) => g.furthest !== null);
  const without = groups.filter((g) => g.furthest === null);

  return (
    <div className="space-y-10">
      <p className="text-sm">
        <Link href="/ready">Be ready</Link>
      </p>
      <section aria-labelledby="work-title" className="max-w-prose">
        <h1 id="work-title" className="mb-3 text-4xl font-semibold">
          Work and career
        </h1>
        <p className="mb-3 text-xl">Is my work about to change?</p>
        <p className="mb-3 text-lg text-ink-secondary">
          Jobs are made of tasks. Robots and physical AI reach tasks, one kind of work at a time.
          Below, for each kind of work, is how far the robots we have published have really got:
          deployed, piloted or only demonstrated, with the evidence.
        </p>
        <p className="text-ink-secondary">
          This describes robots, not people or jobs. A robot deployed in your kind of work does not
          mean your job will change, and no robot listed does not mean it won&apos;t. We do not score
          jobs.
        </p>
      </section>

      <section aria-labelledby="groups-title">
        <h2 id="groups-title" className="mb-3 text-2xl font-semibold">
          Kinds of work
        </h2>
        {withEvidence.length === 0 ? (
          <p className="mb-4 max-w-prose rounded-lg border border-subtle bg-surface p-5" data-testid="work-empty">
            No robot profiles tagged with a kind of work have been published yet. Each kind of work
            fills in as editors publish reviewed evidence.
          </p>
        ) : null}
        <ul className="grid gap-4 md:grid-cols-2" data-testid="work-groups">
          {[...withEvidence, ...without].map((g) => (
            <li key={g.code} id={g.code} className="rounded-lg border border-subtle bg-surface p-5" data-testid="work-group">
              <h3 className="mb-1 text-xl font-semibold">{g.name}</h3>
              <p className="mb-2 text-sm text-ink-secondary">For example: {g.examples}.</p>
              <p className="mb-2" data-testid="work-status">
                {g.furthest ? (
                  <>
                    Furthest: <strong>{BAND_TEXT[g.furthest].name}</strong>. {statusLine(g)}
                  </>
                ) : (
                  statusLine(g)
                )}
              </p>
              {g.evidence.length > 0 ? (
                <details>
                  <summary className="cursor-pointer font-medium">Show the evidence</summary>
                  <ul className="mt-3 space-y-3">
                    {g.evidence.map((e) => (
                      <li key={e.claimId} className="rounded border border-subtle p-3">
                        <p className="font-semibold">
                          <Link href={`/universe/${e.slug}`}>{e.robot}</Link>: {BAND_TEXT[e.band].name.toLowerCase()}
                        </p>
                        <p className="my-1">
                          {propertyLabel(e.property)}: {e.value}
                        </p>
                        <p className="my-1 text-sm">
                          <EvidenceClassChip evidenceClass={e.evidenceClass} showName />
                        </p>
                        {e.quote ? (
                          <blockquote className="border-l-4 border-subtle pl-3 text-ink-secondary">“{e.quote}”</blockquote>
                        ) : null}
                        {e.sourceTitle || e.sourcePublisher ? (
                          <p className="mt-1 text-sm">
                            Source:{" "}
                            {e.sourceUrl ? (
                              <a href={e.sourceUrl} rel="noopener noreferrer">
                                {e.sourceTitle ?? e.sourcePublisher}
                              </a>
                            ) : (
                              (e.sourceTitle ?? e.sourcePublisher)
                            )}
                            {e.sourceTitle && e.sourcePublisher ? `, ${e.sourcePublisher}` : ""}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="now-title" className="max-w-prose">
        <h2 id="now-title" className="mb-2 text-2xl font-semibold">
          What you can do now
        </h2>
        <ol className="list-decimal space-y-2 pl-6">
          <li>Write down the main tasks in your own work, not your job title.</li>
          <li>Find the kind of work each task belongs to above, and see how far robots have really got in it.</li>
          <li>
            Practise judging robot news with <Link href="/ready/demo-or-deployment">Demo or deployment?</Link>: a video
            is not a deployment.
          </li>
          <li>Ask your employer, union or a careers service which of your tasks are being looked at for automation, and what training is offered.</li>
        </ol>
        <p className="mt-4">
          <Link href="/ready/work/path" className="font-semibold" data-testid="work-path-link">
            Take the Work and career learning path
          </Link>{" "}
          (five short lessons, about half an hour), then practise with a{" "}
          <Link href="/ready/cases">readiness case</Link>.
        </p>
      </section>
    </div>
  );
}
