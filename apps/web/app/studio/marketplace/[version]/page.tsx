import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyText } from "../../../../components/marketplace/CompanyText";
import { ConfirmAction } from "../../../../components/marketplace/ConfirmAction";
import { RefusalFields } from "../../../../components/marketplace/RefusalFields";
import { RefusalText } from "../../../../components/marketplace/RefusalText";
import { Address, Fact } from "../../../../components/marketplace/Facts";
import { SolutionView } from "../../../../components/marketplace/SolutionView";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { TextField } from "../../../../components/studio/fields";
import { card, dangerButton, notice, primaryButton, secondaryButton } from "../../../../components/ui-classes";
import { isUuid } from "../../../../lib/auth/cookies";
import { requireStudio } from "../../../../lib/auth/studio";
import { formatWhen } from "../../../../lib/learning/checks";
import { TERM_FIELDS } from "../../../../lib/marketplace/commercial";
import { countryName } from "../../../../lib/marketplace/countries";
import { parseModerationItem, VERSION_STATES, type ModerationItem } from "../../../../lib/marketplace/listings";
import { imageLinks } from "../../../../lib/marketplace/session";
import { DETAIL_FIELDS } from "../../../../lib/marketplace/solutions";
import { askForChanges, checkCompany, publishListing, removeListing } from "../actions";

export const metadata: Metadata = { title: "Check a listing · Studio", robots: { index: false, follow: false } };

const PARTS: Record<string, string> = {
  ...Object.fromEntries(DETAIL_FIELDS.map((f) => [f.name, f.label])),
  stage: "Development stage",
  terms: "Industries, problems and type",
  capabilities: "Capabilities",
  specifications: "Specifications",
  images: "Images",
  claims: "Standards and cybersecurity",
  ...Object.fromEntries(TERM_FIELDS.map((f) => [f.name, f.label])),
  manufacturing_country: "Country where it is made",
  sales_regions: "Where it is sold",
  openness: "Openness",
  company: "The company",
};

const STATES = {
  submitted: "Waiting to be checked",
  published: "Published",
  changes_requested: "We asked for changes, and the company objects",
  removed: "We removed it, and the company objects",
} as const;

/** /studio/marketplace/[version]: one locked copy, the check of its company, and the decision. */
export default async function ModerationItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ version: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { version } = await params;
  const query = await searchParams;
  const ctx = await requireStudio(`/studio/marketplace/${encodeURIComponent(version)}`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Check a listing" />;
  if (!isUuid(version)) notFound();
  let gone = false;
  let item: ModerationItem | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("studio_listing", { p_version_id: version });
    gone = error?.code === "42501" || error?.code === "P0002";
    item = error ? null : parseModerationItem(data);
  } catch {
    item = null;
  }
  if (gone) notFound();
  const links = item ? await imageLinks(ctx.supabase, item.solution.images.map((i) => i.path)) : new Map<string, string>();
  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/marketplace">
      <p className="mb-4">
        <Link href="/studio/marketplace">All listings</Link>
      </p>
      {!item ? (
        <>
          <h1 className="mb-4 text-3xl font-semibold">Check a listing</h1>
          <p role="alert">This page could not be loaded. Reload it to try again.</p>
        </>
      ) : (
        <Item item={item} links={links} checked={query.done === "company"} />
      )}
    </StudioChrome>
  );
}

function Item({ item, links, checked }: { item: ModerationItem; links: ReadonlyMap<string, string>; checked: boolean }) {
  const { identity: c, check, company } = item;
  const waiting = item.state === "submitted";
  const renamed = c.name !== company.name || c.countryCode !== company.countryCode;
  const target = (
    <>
      <input type="hidden" name="version" value={item.id} />
      <input type="hidden" name="hash" value={item.contentHash} />
      <input type="hidden" name="company" value={c.companyId} />
      <input type="hidden" name="revision" value={c.revision} />
    </>
  );
  return (
    <>
      <h1 className="mb-2 break-words text-3xl font-semibold">{item.solution.texts.name}</h1>
      <p className="mb-6 text-ink-secondary">
        {company.name}, version {item.version}. {STATES[item.state]}. Submitted {formatWhen(item.at)}.
      </p>
      {checked ? (
        <p role="status" className={notice} data-testid="moderation-done">
          Saved.
        </p>
      ) : null}

      <section aria-labelledby="identity-title" className={`${card} mb-10 max-w-prose`} data-testid="company-check">
        <h2 id="identity-title" className="mb-2 text-2xl font-semibold">
          1. Does the company exist?
        </h2>
        <dl>
          <Fact label="Name now">{c.name}</Fact>
          <Fact label="Legal name">{c.legalName}</Fact>
          <Fact label="Registration number">{c.registrationNumber}</Fact>
          <Fact label="Country">{c.countryCode ? countryName(c.countryCode) : ""}</Fact>
          <Fact label="Website">
            <Address url={c.websiteUrl} />
          </Fact>
        </dl>
        <p className="mb-4" data-testid="check-state">
          {check ? `Found in: ${check.register}, on ${formatWhen(check.at)}.` : "Not checked, or its details have changed since it was checked."}
        </p>
        <StudioForm
          key={`${c.revision}-${check?.at ?? ""}`}
          action={checkCompany}
          submitLabel={check ? "Save the check again" : "Save the check"}
          submitClassName={secondaryButton}
          testId="check-company"
        >
          {target}
          {check ? <input type="hidden" name="checked" value="yes" /> : null}
          <TextField
            id="register"
            name="register"
            label="Register where you found it"
            hint={`Look the legal name and number up yourself, in the official register of the country. Buyers see this text. ${check ? "Leave it empty to take the check back." : ""}`}
            defaultValue={check?.register}
          />
        </StudioForm>
      </section>

      <section aria-labelledby="copy-title" className="mb-10">
        <h2 id="copy-title" className="mb-2 text-2xl font-semibold">
          2. Is the listing complete, understandable and not misleading?
        </h2>
        <p className="mb-4 max-w-prose">
          Check that no statement about a standard or about cybersecurity reads as if we had certified or tested anything. Reviewers
          of evidence check the documents. Moderators cannot open those, and the listing does not have to wait for them.
        </p>
        <p className="mb-4 max-w-prose">
          Price, delivery time and production capacity are shown as they are now. They are not part of the copy: the company can change
          them after you publish it. If they mislead, ask for changes or remove the listing.
        </p>
        {item.changed ? (
          <p className={`${notice} max-w-prose`} data-testid="changed-parts">
            Different from the published version:{" "}
            {item.changed.length > 0 ? item.changed.map((k) => PARTS[k] ?? k).join(", ") : "nothing"}.
          </p>
        ) : null}
        <SolutionView
          document={item.solution}
          topics={item.topics}
          securityTopics={item.securityTopics}
          assurance={item.assurance}
          commercial={item.commercial}
          links={links}
        />
        <h3 className="mb-2 mt-8 text-xl font-semibold">The company, as the page will show it</h3>
        <CompanyText company={company} assurance={item.assurance} />
      </section>

      {item.earlier.length > 0 ? (
        <section aria-labelledby="earlier-title" className="mb-10 max-w-prose" data-testid="earlier-versions">
          <h2 id="earlier-title" className="mb-2 text-2xl font-semibold">
            Earlier versions
          </h2>
          <ul className="grid gap-4">
            {item.earlier.map((e) => (
              <li key={e.version} className={card}>
                <p className="font-medium">
                  Version {e.version}: {VERSION_STATES[e.state] ?? e.state}, {formatWhen(e.at)}
                </p>
                {e.note ? <RefusalText reasons={e.reasons} note={e.note} /> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {waiting ? (
        <>
          <section aria-labelledby="publish-title" className="mb-10 max-w-prose">
            <h2 id="publish-title" className="mb-2 text-2xl font-semibold">
              3. Publish it
            </h2>
            {!check ? (
              <p data-testid="publish-blocked">Check the company first.</p>
            ) : renamed ? (
              <p data-testid="publish-blocked">
                The company has changed its name or country since it submitted this. Ask for changes, so that it submits again.
              </p>
            ) : (
              <ConfirmAction
                action={publishListing}
                title="Publish this version?"
                body="It replaces the version that is published now, if there is one. The page says that the company states all of it and that we have not tested the product."
                confirmLabel="Yes, publish it"
                submitLabel="Publish it"
                submitClassName={primaryButton}
                testId="publish-listing"
              >
                {target}
              </ConfirmAction>
            )}
          </section>
          <section aria-labelledby="changes-title" className="max-w-prose">
            <h2 id="changes-title" className="mb-2 text-2xl font-semibold">
              Or ask for changes
            </h2>
            <StudioForm action={askForChanges} submitLabel="Ask for changes" submitClassName={secondaryButton} testId="ask-for-changes">
              {target}
              <RefusalFields />
            </StudioForm>
          </section>
        </>
      ) : item.state !== "published" ? (
        <section aria-labelledby="objection-title" className="max-w-prose" data-testid="objection-decision">
          <h2 id="objection-title" className="mb-2 text-2xl font-semibold">
            3. What we told the company
          </h2>
          <RefusalText reasons={item.reasons} note={item.note} />
          <p>
            Answer its objection under <Link href="/studio/marketplace">Listings</Link>. You cannot publish or remove this version.
          </p>
        </section>
      ) : (
        <section aria-labelledby="remove-title" className="max-w-prose">
          <h2 id="remove-title" className="mb-2 text-2xl font-semibold">
            3. Remove it
          </h2>
          <p className="mb-4">It disappears at once. Its address says that the listing was withdrawn, and does not say why.</p>
          <ConfirmAction
            action={removeListing}
            title="Remove this listing?"
            body="Buyers can no longer read it. The company sees your reasons and your message, and can submit again."
            confirmLabel="Yes, remove it"
            submitLabel="Remove the listing"
            submitClassName={dangerButton}
            fields={["reasons", "note"]}
            testId="remove-listing"
          >
            {target}
            <RefusalFields />
          </ConfirmAction>
        </section>
      )}
    </>
  );
}
