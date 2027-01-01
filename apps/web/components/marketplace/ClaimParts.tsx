import Link from "next/link";
import type { ReactNode } from "react";
import { formatWhen } from "../../lib/learning/checks";
import {
  BASIS_TEXT,
  CONTROLS,
  DOCUMENT_TYPES,
  labelOf,
  type Assurance,
  type Claim,
  type ClaimStatus,
  type EvidenceDocument,
} from "../../lib/marketplace/assurance";
import type { Topic } from "../../lib/marketplace/listings";
import { card } from "../ui-classes";

/** How far something is checked, in words. All labels look the same: none of them is a seal of approval. */
export function AssuranceLabel({ label }: { label: string | undefined }) {
  return (
    <span className="inline-block rounded border border-control bg-surface px-2 py-0.5 text-sm font-semibold" data-testid="assurance-label">
      {labelOf(label).name}
    </span>
  );
}

/** What the company says about a document. The file itself is never public. */
export function DocumentText({ document: d, children }: { document: EvidenceDocument; children?: ReactNode }) {
  return (
    <>
      <p className="break-words font-medium">{d.title}</p>
      <p className="break-words text-sm text-ink-secondary">
        {DOCUMENT_TYPES[d.type] ?? "Document"}, issued by {d.issuer}
        {d.reference ? `, number ${d.reference}` : ""}. Issued {formatWhen(d.issuedOn)}
        {d.expiresOn ? `, expires ${formatWhen(d.expiresOn)}` : ", with no expiry date"}.
      </p>
      <p className="whitespace-pre-line break-words text-sm">Covers: {d.scope}</p>
      {children}
    </>
  );
}

/** One statement with its label, and each document with its own. */
export function ClaimText({ claim: c, status }: { claim: Claim; status: ClaimStatus | undefined }) {
  return (
    <>
      <p className="mb-2">
        <AssuranceLabel label={status?.label} />
      </p>
      {c.control ? <p className="font-medium">{CONTROLS[c.control] ?? c.control}</p> : null}
      {c.basis ? <p>{BASIS_TEXT[c.basis] ?? ""}</p> : null}
      {c.edition ? <p>Edition or part: {c.edition}</p> : null}
      {c.detail ? <p className="whitespace-pre-line break-words">{c.detail}</p> : null}
      {status?.replacedBy ? <p>This has been replaced by {status.replacedBy}.</p> : null}
      {c.documents.length > 0 ? (
        <ul className="mt-2 grid gap-3 border-l-2 border-subtle pl-3">
          {c.documents.map((d) => {
            const s = status?.documents.get(d.id);
            return (
              <li key={d.id}>
                <DocumentText document={d}>
                  <p className="mt-1 text-sm">
                    <AssuranceLabel label={s?.label} /> {s?.reviewedAt ? `Last checked ${formatWhen(s.reviewedAt)}` : ""}
                  </p>
                </DocumentText>
              </li>
            );
          })}
        </ul>
      ) : null}
    </>
  );
}

/** Statements about standards, laws and markings. */
export function FrameworkClaims({ claims, assurance, empty }: { claims: readonly Claim[]; assurance: Assurance; empty: string }) {
  if (claims.length === 0) return <p>{empty}</p>;
  return (
    <ul className="grid gap-4">
      {claims.map((c) => (
        <li key={c.id} className={card}>
          <p className="break-words font-semibold">{c.name}</p>
          {c.title && c.title !== c.name ? <p className="mb-1 text-sm text-ink-secondary">{c.title}</p> : null}
          <ClaimText claim={c} status={assurance.get(c.id)} />
        </li>
      ))}
    </ul>
  );
}

/** Every cybersecurity topic, so that one without an answer is shown as missing. */
export function SecurityClaims({
  claims,
  assurance,
  topics,
}: {
  claims: readonly Claim[];
  assurance: Assurance;
  topics: readonly Topic[];
}) {
  return (
    <dl>
      {topics.map((t) => {
        const c = claims.find((x) => x.code === t.code);
        return (
          <div key={t.code} className="mb-4">
            <dt className="font-medium">{t.name}</dt>
            <dd className="m-0">{c ? <ClaimText claim={c} status={assurance.get(c.id)} /> : "Not provided"}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Both parts as a reader sees them. */
export function AssuranceSections({
  claims,
  version,
  assurance,
  topics,
}: {
  claims: readonly Claim[] | null;
  version: string;
  assurance: Assurance;
  topics: readonly Topic[];
}) {
  const about = (
    <p className="mb-3 text-sm text-ink-secondary">
      The company states this about {version ? `product version ${version}` : "its product, without saying which version"}. The label
      says how far we have checked a document for it. We have not tested the product. <Link href="/trust">What the labels mean</Link>
    </p>
  );
  return (
    <>
      <h3 className="mb-2 mt-8 text-xl font-semibold">Standards and laws</h3>
      <div data-testid="solution-standards">
        {claims === null ? (
          <p>This was submitted before we asked about standards.</p>
        ) : (
          <>
            {about}
            <FrameworkClaims
              claims={claims.filter((c) => c.subject === "framework")}
              assurance={assurance}
              empty="Not provided. Ask the company which standards and laws concern this product."
            />
          </>
        )}
      </div>
      <h3 className="mb-2 mt-8 text-xl font-semibold">Cybersecurity</h3>
      <div data-testid="solution-security">
        {claims === null ? (
          <p>This was submitted before we asked about cybersecurity.</p>
        ) : (
          <>
            {about}
            <SecurityClaims claims={claims.filter((c) => c.subject === "security")} assurance={assurance} topics={topics} />
          </>
        )}
      </div>
    </>
  );
}
