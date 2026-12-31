import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import { brand, EvidenceClassChip, evidenceClassText, formatLongDate, LastVerified, MaturityLabel } from "@platform/ui";
import { findConflicts } from "../../../lib/profile/conflicts";
import { isSoftwareClaim, propertyLabel } from "../../../lib/profile/properties";
import { isSafetyStandardClaim } from "../../../lib/profile/safety-standards";
import { isDueForReverification, todayIso } from "../../../lib/profile/reverification";
import { compareHref } from "../../../lib/universe/compare";
import { STATUS_LABEL } from "../../../lib/connections";
import { loadProfile } from "../../../lib/profile/load";
import { cardAlt, cardPath, shareCard } from "../../../lib/profile/share-card";
import { DISPUTED_LABEL } from "../../../lib/profile/format";
import { claimValueText, evidenceMix, type ProfileSnapshot } from "../../../lib/profile/snapshot";
import { ModelFigure } from "../../../components/art/ModelFigures";
import { CorrectionsList } from "../../../components/CorrectionsList";
import { AutonomySection } from "../../../components/universe/AutonomySection";
import { ClaimConflicts } from "../../../components/universe/ClaimConflicts";
import { OriginalSources } from "../../../components/universe/OriginalSources";
import { ProfileContentNote } from "../../../components/universe/ProfileContentNote";
import { SafetyStandards } from "../../../components/universe/SafetyStandards";
import { VersionHistory } from "../../../components/universe/VersionHistory";
import { parseHistory, type ProfileVersion } from "../../../lib/profile/history";
import { makerPage, originalSources, type OriginalSource } from "../../../lib/profile/original-sources";
import { parseSourceTypes, sourcesSummary, type SourceType } from "../../../lib/profile/source-types";
import { categoriesForProfile, isTwoDOnly } from "../../../lib/universe/categories";
import { bodyFormByCode } from "../../../lib/universe/body-forms";
import { formatDay, loadCorrections, withdrawalFor, type CorrectionEntry } from "../../../lib/corrections";
import { isWorkTaskGroup, workTaskGroupName } from "../../../lib/readiness/work";
import { pageMetadata } from "../../../lib/seo/site";
import { SLUG_PATTERN } from "../../../lib/studio/parse";
import { createSupabasePublicClient } from "../../../lib/supabase/public";
import { LicensedModel } from "../../../components/models/LicensedModel";
import { liveModelFor, type LiveModel } from "../../../lib/models/published";
import { FIDELITY_LABELS, licenceAnchor } from "../../../lib/models/records";

/** Static with periodic regeneration; publishing also revalidates this path. */
export const revalidate = 300;

interface PublicRpcClient {
  rpc(fn: "profile_history" | "profile_source_types", args: { p_slug: string }): PromiseLike<{ data: unknown; error: unknown }>;
}

/** The published versions, newest first; empty when they cannot be read, so the page still renders. */
async function loadHistory(slug: string): Promise<ProfileVersion[]> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return [];
  const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("profile_history", { p_slug: slug });
  return error ? [] : parseHistory(data);
}

/** The kind of each quoted source, by address; empty when it cannot be read. */
async function loadSourceTypes(slug: string): Promise<Map<string, SourceType>> {
  const supabase = createSupabasePublicClient();
  if (!supabase) return new Map();
  const { data, error } = await (supabase as unknown as PublicRpcClient).rpc("profile_source_types", { p_slug: slug });
  return parseSourceTypes(error ? null : data);
}

/** A profile that was withdrawn keeps a notice at its address (STU-12), instead of "not found". */
const findWithdrawal = cache(async (slug: string): Promise<CorrectionEntry | null> => {
  if (!SLUG_PATTERN.test(slug)) return null;
  const log = await loadCorrections(slug);
  return log.kind === "ok" ? withdrawalFor(log.entries, slug) : null;
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await loadProfile(slug);
  if (!loaded) {
    const withdrawn = await findWithdrawal(slug);
    return withdrawn
      ? { title: `${withdrawn.name}: withdrawn`, robots: { index: false, follow: true } }
      : { title: "Profile not found" };
  }
  return pageMetadata({
    title: `${loaded.profile.name}: evidence profile`,
    description: loaded.profile.summary ?? `What ${loaded.profile.name} can verifiably do, with sources.`,
    path: `/universe/${loaded.profile.slug}`,
    siteName: brand.productName,
    type: "article",
    image: { url: cardPath(slug, loaded.versionNo), alt: cardAlt(shareCard(loaded.profile)), width: 1200, height: 630 },
  });
}

/** S03 evidence profile (J04): rendered from the latest immutable published version. */
export default async function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loaded = await loadProfile(slug);
  if (!loaded) {
    const withdrawn = await findWithdrawal(slug);
    if (withdrawn) return <WithdrawnProfile entry={withdrawn} />;
    notFound();
  }
  const { profile: p, versionNo, publishedOn } = loaded;
  const [corrections, history, sourceTypes] = await Promise.all([
    loadCorrections(slug),
    loadHistory(slug),
    loadSourceTypes(slug),
  ]);
  const earlierValues = new Set(history.flatMap((v) => v.retired.map((c) => c.property)));
  const corrected = corrections.kind === "ok" ? corrections.entries.filter((c) => c.kind === "correction") : [];
  const mix = evidenceMix(p.claims);
  const publishedLong = publishedOn ? formatLongDate(publishedOn) : null;
  const evidencedLong = p.deploymentEvidencedOn ? formatLongDate(p.deploymentEvidencedOn) : null;
  const categories = categoriesForProfile(p);
  const policy2d = isTwoDOnly(p);
  const liveModel = policy2d ? null : await liveModelFor(p.slug);
  const today = todayIso();

  const softwareClaims = p.claims.filter(isSoftwareClaim);
  const safetyClaims = p.claims.filter(isSafetyStandardClaim);
  const sources = originalSources(p.claims, sourceTypes);
  const maker = makerPage(sources, p.nonAffiliationName);
  const conflicts = findConflicts(p.claims);
  const conflicting = new Set(conflicts.flatMap((c) => c.claims));
  const otherClaims = p.claims.filter((c) => !isSoftwareClaim(c) && !isSafetyStandardClaim(c) && !conflicting.has(c));
  const claimCard = (c: ProfileSnapshot["claims"][number], sources: ReactNode = null) => (
        <div key={c.id} id={`claim-${c.id}`} className="scroll-mt-24 rounded-lg border border-subtle bg-surface p-4" data-testid="public-claim">
          <dt className="text-lg font-semibold">{propertyLabel(c.property)}</dt>
          <dd>
            {c.disputed ? (
              <p className="mb-1 font-semibold" data-testid="claim-disputed">
                <Link href="/methods#confidence">{DISPUTED_LABEL}</Link>
              </p>
            ) : null}
            <p className="mb-2 text-xl">{claimValueText(c)}</p>
            {c.disputed ? (
              <p className="mb-2 max-w-prose" data-testid="claim-dispute-note">
                {c.disputeNote ? (
                  <>
                    <strong>The other side:</strong> {c.disputeNote}
                  </>
                ) : (
                  "Someone contests this. We have not established whether it is true."
                )}
              </p>
            ) : null}
            {sources}
            <p className="mb-2 flex flex-wrap items-center gap-3 text-sm">
              <EvidenceClassChip evidenceClass={c.evidenceClass} showName />
              {c.confidence ? <span>Confidence: {c.confidence}</span> : null}
              {c.unverified && c.evidenceClass !== "UC" ? <span className="font-semibold">Unverified</span> : null}
              {c.inference ? <span>Editorial inference</span> : null}
              {c.capabilityStatus ? <span>{STATUS_LABEL[c.capabilityStatus]}</span> : null}
              {c.capabilityClass ? (
                <Link href={`/universe/connections#capability-${c.capabilityClass.slug}`}>
                  Connections: {c.capabilityClass.name}
                </Link>
              ) : null}
              {c.taskGroup && isWorkTaskGroup(c.taskGroup) ? (
                <Link href={`/ready/work#${c.taskGroup}`}>Kind of work: {workTaskGroupName(c.taskGroup)}</Link>
              ) : null}
              {c.lastVerified ? (
                <LastVerified date={c.lastVerified} dueForReverification={isDueForReverification(c.reverifyDue, today)} />
              ) : null}
            </p>
            {earlierValues.has(c.property) ? (
              <p className="mb-2 text-sm">
                <a href="#history">Earlier values for {propertyLabel(c.property).toLowerCase()}</a>
              </p>
            ) : null}
            <details>
              <summary className="cursor-pointer">{sourcesSummary(c.references, sourceTypes)}</summary>
              <ul className="mt-2 grid gap-3">
                {c.references.map((r, i) => {
                  const type = r.url ? sourceTypes.get(r.url) : undefined;
                  return (
                  <li key={i}>
                    <blockquote className="mb-1 border-l-4 border-subtle pl-3">“{r.quote}”</blockquote>
                    <p className="text-sm">
                      {r.url ? (
                        <a href={r.url} rel="noopener noreferrer">
                          {r.title ?? r.url}
                        </a>
                      ) : (
                        (r.title ?? "Untitled source")
                      )}
                      {r.publisher ? `, ${r.publisher}` : ""}
                      {r.locator ? ` (${r.locator})` : ""}
                    </p>
                    {type ? (
                      <p className="text-sm">
                        <Link href="/methods#source-types">Kind of source</Link>: {type.name}
                        {type.stateLinked ? <strong>, state-linked media</strong> : null}
                      </p>
                    ) : null}
                    <p className="text-sm text-ink-secondary">
                      {r.publishedOn ? `Published ${r.publishedOn}. ` : ""}
                      {r.retrievedOn ? `Read ${r.retrievedOn}, ${r.fetchModeLabel}.` : `Source ${r.fetchModeLabel}.`}
                      {r.archivedUrl ? (
                        <>
                          {" "}
                          <a href={r.archivedUrl} rel="noopener noreferrer">
                            Archived copy
                          </a>
                        </>
                      ) : null}
                    </p>
                  </li>
                  );
                })}
              </ul>
            </details>
          </dd>
        </div>
  );

  return (
    <article aria-labelledby="profile-title">
      {p.contentNote ? <ProfileContentNote name={p.name} note={p.contentNote} /> : null}
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <p className="crumbs">
              <Link href="/universe">Robotics Universe</Link>
              {categories.map((c) => (
                <span key={c.code}>
                  {" / "}
                  <Link href={`/universe/category/${c.code}`}>{c.name}</Link>
                </span>
              ))}
            </p>
            <p className="ds-eyebrow">Evidence profile</p>
            <h1 id="profile-title" className="ds-title scroll-mt-24" tabIndex={-1}>
              {p.name}
            </h1>
            {p.modelLine ? <p className="mb-3 text-ink-secondary">{p.modelLine}</p> : null}
            <div className="mb-3 flex flex-wrap items-center gap-3">
              {p.maturity ? <MaturityLabel maturity={p.maturity} discontinued={p.deploymentStatusDiscontinued} /> : null}
              {p.lastVerified ? (
                <LastVerified
                  date={p.lastVerified}
                  variant="profile"
                  nextCheckDue={p.nextCheckDue ? (formatLongDate(p.nextCheckDue) ?? p.nextCheckDue) : undefined}
                  dueForReverification={isDueForReverification(p.nextCheckDue, today)}
                />
              ) : null}
            </div>
            {p.deploymentStatus ? (
              <p className="mb-2">
                Deployment status: <strong>{p.deploymentStatus}</strong>
                {evidencedLong ? ` (evidenced ${evidencedLong})` : ""}
              </p>
            ) : null}
            {p.summary ? <p className="mb-3 max-w-prose text-lg">{p.summary}</p> : null}
            {sources.length > 0 ? (
              <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="source-links">
                {maker ? (
                  <a className="ds-btn ds-btn--ghost" href={maker.url} rel="noopener noreferrer">
                    Maker’s page: {maker.host}
                  </a>
                ) : null}
                <a href="#sources-title">
                  {sources.length === 1 ? "The original source" : `All ${sources.length} original sources`}
                </a>
              </p>
            ) : null}
            {p.nonAffiliationName ? (
              <p className="max-w-prose text-sm text-ink-secondary" data-testid="non-affiliation">
                {brand.productName} is not affiliated with, endorsed by or sponsored by {p.nonAffiliationName}. Names are used
                only to identify the robot.
              </p>
            ) : null}
          </div>
          <aside aria-label="Media" className="featured-empty self-start" data-testid="profile-media">
            {policy2d ? (
              <p>Shown in 2D by policy: {brand.productName} does not present military or security-sensitive systems as interactive models.</p>
            ) : (
              <ProfileMedia name={p.name} bodyForm={p.bodyForm} model={liveModel} maker={maker} />
            )}
          </aside>
        </div>
      </header>

      <section aria-labelledby="glance-title" className="mb-8">
        <h2 id="glance-title" className="mb-2 text-2xl font-semibold">
          At a glance
        </h2>
        <p data-testid="evidence-mix">
          {p.claims.length} {p.claims.length === 1 ? "claim" : "claims"}
          {mix.length > 0 ? ": " : ""}
          {mix.map((m, i) => (
            <span key={m.evidenceClass}>
              {i > 0 ? ", " : ""}
              {m.count} {evidenceClassText[m.evidenceClass].name.toLowerCase()}
            </span>
          ))}
          .
        </p>
        {conflicts.length > 0 ? (
          <p className="mt-2" data-testid="conflict-summary">
            Published values differ for:{" "}
            {conflicts.map((c, i) => (
              <span key={c.property}>
                {i > 0 ? ", " : ""}
                <a href={`#conflict-${c.property}`}>{c.label}</a>
              </span>
            ))}
            .
          </p>
        ) : null}
      </section>

      <AutonomySection assessments={p.autonomy} claims={p.claims} />

      <SafetyStandards
        name={p.name}
        slug={p.slug}
        forHomes={categories.some((c) => c.code === "domestic")}
        claims={safetyClaims}
        renderClaim={claimCard}
      />

      <section aria-labelledby="software-title" className="mb-8" data-testid="profile-software">
        <h2 id="software-title" className="mb-2 text-2xl font-semibold">
          Software stack
        </h2>
        <p className="mb-4 max-w-prose text-ink-secondary">
          The software the robot runs and is programmed with: operating system, frameworks, developer kits, AI models and
          apps, as its sources describe them.
        </p>
        {softwareClaims.length > 0 ? (
          <dl className="grid gap-6">{softwareClaims.map((c) => claimCard(c))}</dl>
        ) : (
          <p className="max-w-prose">No software stack is documented for this profile yet.</p>
        )}
      </section>

      <section aria-labelledby="claims-title" className="mb-8">
        <h2 id="claims-title" className="mb-2 text-2xl font-semibold">
          What the evidence says
        </h2>
        <p className="mb-4 max-w-prose text-ink-secondary">
          Each statement shows how strong its evidence is and quotes its source word for word.{" "}
          <Link href="/methods">How we label evidence</Link>.
        </p>
        <ClaimConflicts conflicts={conflicts} renderClaim={claimCard} />
        {otherClaims.length > 0 ? <dl className="grid gap-6">{otherClaims.map((c) => claimCard(c))}</dl> : null}
      </section>

      <OriginalSources sources={sources} />

      {corrected.length > 0 ? (
        <section aria-labelledby="corrections-title" className="mb-8 max-w-prose" data-testid="profile-corrections">
          <h2 id="corrections-title" className="mb-2 text-2xl font-semibold">
            Corrections
          </h2>
          <CorrectionsList entries={corrected} showName={false} />
        </section>
      ) : null}

      {history.length > 1 ? <VersionHistory versions={history} /> : null}

      {p.maturity !== "speculative" ? (
        <p className="mb-6">
          <Link href={compareHref([p.slug])} data-testid="compare-link">
            Compare {p.name} with other robots
          </Link>
        </p>
      ) : null}

      <footer className="border-t border-subtle pt-4 text-sm text-ink-secondary">
        <p>
          {versionNo ? `Version ${versionNo}` : "Published version"}
          {publishedLong ? `, published ${publishedLong}` : ""}. Published versions are never edited in place.{" "}
          See the <Link href="/corrections">corrections log</Link>, or{" "}
          <Link href={`/corrections/report?profile=${p.slug}`}>report an error on this profile</Link>.
        </p>
        <p className="mt-2">
          Sharing this profile? Links to it show{" "}
          <a href={cardPath(p.slug, versionNo)} data-testid="share-card-link">
            this image card
          </a>
          , with the maturity label and the non-affiliation note.
        </p>
      </footer>
    </article>
  );
}

function WithdrawnProfile({ entry }: { entry: CorrectionEntry }) {
  const day = formatDay(entry.loggedOn);
  return (
    <article aria-labelledby="withdrawn-title" className="ds-space" data-testid="profile-withdrawn">
      <p className="ds-eyebrow">Evidence profile</p>
      <h1 id="withdrawn-title" className="ds-title">
        {entry.name} has been withdrawn
      </h1>
      <p className="mb-2 max-w-prose">
        We took this profile off the site{day ? ` on ${day}` : ""}. The reason we gave:
      </p>
      <blockquote className="mb-4 max-w-prose border-l-4 border-subtle pl-3">{entry.summary}</blockquote>
      <p className="max-w-prose">
        Every withdrawal and correction is listed in the <Link href="/corrections">corrections log</Link>. You can
        also <Link href="/universe">browse the profiles that are published</Link>.
      </p>
    </article>
  );
}

/**
 * The media panel. A licensed model shows its reviewed still image first. Without one, the panel
 * shows an ORIGINAL drawing of the same kind of body, clearly labelled, never presented as the
 * product itself. Makers' photos are theirs, so the panel links to the maker's page instead.
 */
function ProfileMedia({
  name,
  bodyForm,
  model,
  maker,
}: {
  name: string;
  bodyForm: string | null;
  model: LiveModel | null;
  maker: OriginalSource | null;
}) {
  if (model?.fallback) {
    return (
      <LicensedModel
        name={name}
        modelUrl={model.modelUrl}
        fallbackUrl={model.fallbackUrl}
        altText={model.fallback.altText}
        fidelity={FIDELITY_LABELS[model.fidelity_label] ?? "Model"}
        fidelityNote={model.fidelity_note}
        attribution={model.attribution}
        spdxId={model.spdx_id}
        licenceHref={`/licences#${licenceAnchor(model.slug)}`}
      />
    );
  }
  const pictures = maker ? (
    <p className="mt-3 text-sm">
      For pictures of {name} itself, go to{" "}
      <a href={maker.url} rel="noopener noreferrer">
        the maker’s page
      </a>
      .
    </p>
  ) : null;
  const form = bodyFormByCode(bodyForm);
  if (form?.explorerModel && form.modelPhrase) {
    return (
      <div data-testid="profile-illustrative-model">
        <figure>
          <ModelFigure model={form.explorerModel} className="mx-auto mb-3 block h-64 w-full" />
          <figcaption>
            <span className="mb-2 block font-semibold">Illustration: this is not {name}</span>
            <span className="block text-sm text-ink-secondary">
              Our own drawing of {form.modelPhrase}, to show the general kind of body. An image and a 3D view of {name} itself
              appear here only when a licensed model has passed licence and content checks.
            </span>
          </figcaption>
        </figure>
        {pictures}
        <p className="mt-3">
          <Link className="ds-btn ds-btn--primary" href={`/explore?model=${form.explorerModel}`}>
            Explore this kind of robot in 3D
          </Link>
        </p>
      </div>
    );
  }
  return (
    <>
      <p className="mb-2 font-semibold">No 3D view for this robot yet</p>
      <p className="text-sm text-ink-secondary">
        A 3D view of this robot appears here only when a licensed model has passed licence and content checks, and an
        illustrative model of its kind of body appears once editors set its body form. Everything we know about this
        robot is in the text below.
      </p>
      {pictures}
      <p className="mt-3 text-sm">
        <Link href="/explore">See how robots like this are built in the 3D explorer</Link>
      </p>
    </>
  );
}
