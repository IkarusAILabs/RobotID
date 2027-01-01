import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AssuranceLabel } from "../../../../../../../components/marketplace/ClaimParts";
import { Fact } from "../../../../../../../components/marketplace/SolutionView";
import { StudioChrome, StudioNotConfigured } from "../../../../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../../../../components/studio/StudioForm";
import { CheckboxField, RadioGroup, TextArea } from "../../../../../../../components/studio/fields";
import { card, notice } from "../../../../../../../components/ui-classes";
import { isUuid } from "../../../../../../../lib/auth/cookies";
import { requireStudio } from "../../../../../../../lib/auth/studio";
import { formatDay } from "../../../../../../../lib/learning/academy";
import {
  BASIS_TEXT,
  CHECKS,
  CONTROLS,
  DOCUMENT_TYPES,
  formatSize,
  INDEPENDENT_TYPES,
  OPINIONS,
  parseEvidenceItem,
  type EvidenceItem,
} from "../../../../../../../lib/marketplace/assurance";
import { countryName } from "../../../../../../../lib/marketplace/countries";
import { reviewEvidence } from "../../../actions";

export const metadata: Metadata = { title: "Review a document · Studio", robots: { index: false, follow: false } };

/** /studio/marketplace/evidence/[version]/[claim]/[document]: one document, for one statement in one copy. */
export default async function EvidenceItemPage({
  params,
}: {
  params: Promise<{ version: string; claim: string; document: string }>;
}) {
  const { version, claim, document } = await params;
  const path = ["/studio/marketplace/evidence", version, claim, document].map((p, i) => (i ? encodeURIComponent(p) : p)).join("/");
  const ctx = await requireStudio(path);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Review a document" />;
  if (!isUuid(version) || !isUuid(claim) || !isUuid(document)) notFound();
  let gone = false;
  let item: EvidenceItem | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("studio_evidence_item", {
      p_version_id: version,
      p_claim_id: claim,
      p_document_id: document,
    });
    gone = error?.code === "42501" || error?.code === "P0002";
    item = error ? null : parseEvidenceItem(data);
  } catch {
    item = null;
  }
  if (gone) notFound();
  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/marketplace">
      <p className="mb-4">
        <Link href="/studio/marketplace/evidence">All evidence</Link>
      </p>
      {!item ? (
        <>
          <h1 className="mb-4 text-3xl font-semibold">Review a document</h1>
          <p role="alert">This page could not be loaded. Reload it to try again.</p>
        </>
      ) : (
        <Item item={item} />
      )}
    </StudioChrome>
  );
}

function Item({ item }: { item: EvidenceItem }) {
  const { claim: c, document: d } = item;
  const last = item.reviews.find((r) => r.exact);
  // The first of two opinions does not become the second by giving it again.
  const waitsForOther = last?.mine === true && last.opinion === "independently_assessed" && last.level === "document_verified";
  const independent = INDEPENDENT_TYPES.includes(d.type);
  return (
    <div className="max-w-prose">
      <h1 className="mb-2 break-words text-3xl font-semibold">{d.title}</h1>
      <p className="mb-6">
        Now: <AssuranceLabel label={item.label} />
      </p>

      <section aria-labelledby="claim-title" className={`${card} mb-6`} data-testid="evidence-claim">
        <h2 id="claim-title" className="mb-2 text-2xl font-semibold">
          1. What the company states
        </h2>
        <dl>
          <Fact label="About">{c.title && c.title !== c.name ? `${c.name}: ${c.title}` : c.name}</Fact>
          <Fact label="What it says it has done">{c.control ? (CONTROLS[c.control] ?? c.control) : (BASIS_TEXT[c.basis] ?? "")}</Fact>
          {c.subject === "framework" ? <Fact label="Edition, part or level">{c.edition}</Fact> : null}
          <Fact label="In its words">{c.detail}</Fact>
          {item.aboutCompany ? null : (
            <>
              <Fact label="Product">{item.solution}</Fact>
              <Fact label="Product version">{item.productVersion}</Fact>
            </>
          )}
          <Fact label="Company">{item.company}</Fact>
          <Fact label="Legal name">{item.identity.legalName}</Fact>
          <Fact label="Registration number">{item.identity.registrationNumber}</Fact>
          <Fact label="Country">{item.identity.countryCode ? countryName(item.identity.countryCode) : ""}</Fact>
        </dl>
      </section>

      <section aria-labelledby="document-title" className={`${card} mb-6`} data-testid="evidence-document">
        <h2 id="document-title" className="mb-2 text-2xl font-semibold">
          2. The document
        </h2>
        <dl>
          <Fact label="Kind">{DOCUMENT_TYPES[d.type] ?? d.type}</Fact>
          <Fact label="Issued by">{d.issuer}</Fact>
          <Fact label="Number">{d.reference}</Fact>
          <Fact label="Covers">{d.scope}</Fact>
          <Fact label="Issued">{formatDay(d.issuedOn)}</Fact>
          <Fact label="Expires">{d.expiresOn ? formatDay(d.expiresOn) : "No expiry date"}</Fact>
          <Fact label="Added">{formatDay(d.uploadedAt)}</Fact>
        </dl>
        <p className={notice}>
          <strong>Nobody has scanned this file for malware.</strong> Open it only on a computer that is up to date, in a program that
          does not run what is inside it. Do not follow links in it or pass it on, and delete your copy afterwards.
        </p>
        <p>
          {/* A plain link: the address answers with the file, so it must not be fetched ahead. */}
          <a href={`/workspace/evidence/${d.id}`}>
            Download the file ({d.fileType.toUpperCase()}, {formatSize(d.fileSize)})
          </a>
        </p>
        <p className="mt-2 break-all text-sm text-ink-secondary">SHA-256: {d.fileHash}</p>
      </section>

      {item.reviews.length > 0 ? (
        <section aria-labelledby="reviews-title" className="mb-6" data-testid="evidence-reviews">
          <h2 id="reviews-title" className="mb-2 text-2xl font-semibold">
            Reviewed before
          </h2>
          <ul className="grid gap-3">
            {item.reviews.map((r, i) => (
              <li key={i} className={card}>
                <p>
                  {OPINIONS[r.opinion] ?? r.opinion}, {formatDay(r.at)}
                  {r.mine ? ", by you" : ""}
                </p>
                {r.exact ? null : (
                  <p className="break-words text-sm text-ink-secondary">
                    This was about the same file for another statement, wording or version{r.detail ? `: “${r.detail}”` : ""}. It does not
                    count here.
                  </p>
                )}
                {r.note ? <p className="whitespace-pre-line break-words">{r.note}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="decide-title">
        <h2 id="decide-title" className="mb-2 text-2xl font-semibold">
          3. What you found
        </h2>
        {item.own ? (
          <p data-testid="evidence-own">You supplied this document or submitted this version, so somebody else has to review it.</p>
        ) : (
          <>
            {waitsForOther ? (
              <p className={notice}>
                You have said “Independently assessed”. Another reviewer has to say the same. You can still change your mind below.
              </p>
            ) : null}
            <StudioForm action={reviewEvidence} submitLabel="Save the review" testId="review-evidence">
              <input type="hidden" name="version" value={item.versionId} />
              <input type="hidden" name="claim" value={c.id} />
              <input type="hidden" name="document" value={d.id} />
              <input type="hidden" name="hash" value={item.reviewHash} />
              <RadioGroup
                id="opinion"
                name="opinion"
                legend="Your answer"
                options={Object.entries(OPINIONS)
                  .filter(([value]) => value !== "independently_assessed" || independent)
                  .map(([value, label]) => ({ value, label }))}
              />
              <fieldset id="checks" tabIndex={-1} className="mb-4">
                <legend className="mb-2 font-medium">
                  What you have checked yourself{independent ? ". The last two are only for “Independently assessed”" : ""}
                </legend>
                {Object.entries(CHECKS)
                  .filter(([, check]) => independent || !check.independent)
                  .map(([code, check]) => (
                    <CheckboxField key={code} id={`check-${code}`} name="checks" value={code} label={check.label} />
                  ))}
              </fieldset>
              <TextArea
                id="note"
                name="note"
                label="Message to the company"
                hint="Needed if you do not accept it. 10 to 1,000 characters. The company reads it, and does not see who you are."
                rows={4}
              />
            </StudioForm>
          </>
        )}
      </section>
    </div>
  );
}
