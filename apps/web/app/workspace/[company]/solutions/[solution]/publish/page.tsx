import type { Metadata } from "next";
import Link from "next/link";
import { CompanyText } from "../../../../../../components/marketplace/CompanyText";
import { ConfirmAction } from "../../../../../../components/marketplace/ConfirmAction";
import { ObjectionForm, ObjectionText } from "../../../../../../components/marketplace/ObjectionParts";
import { RefusalText } from "../../../../../../components/marketplace/RefusalText";
import { SolutionFrame, SolutionTarget } from "../../../../../../components/marketplace/SolutionFrame";
import { SolutionView } from "../../../../../../components/marketplace/SolutionView";
import { WorkspaceUnavailable } from "../../../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../../../components/studio/StudioForm";
import { CheckboxField } from "../../../../../../components/studio/fields";
import { card, dangerButton } from "../../../../../../components/ui-classes";
import { formatWhen } from "../../../../../../lib/learning/checks";
import { imageLinks, requireSolution } from "../../../../../../lib/marketplace/session";
import { COMPANY_GAPS, STATEMENT } from "../../../../../../lib/marketplace/submission";
import { cancelSubmission, submitSolution, withdrawSolution } from "../../actions";

export const metadata: Metadata = { title: "Publish the solution", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  submitted: "Submitted. We check the company and the text, and the answer appears here. The site does not send you a message.",
  cancelled: "Taken back. It is no longer waiting, and nothing was published.",
  objected: "Your objection is sent. Our answer will appear here.",
  withdrawn: "The listing is withdrawn. Its address now says so.",
};

/** /workspace/[company]/solutions/[solution]/publish: submit a copy, follow it, withdraw a listing. */
export default async function PublishPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; solution: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireSolution(params, "publish");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Publish" />;
  const { solution: s, company } = ctx;
  const { submitted, published, answer, companyGaps, contentHash, objections } = s.listing;
  const objected = objections.find((o) => o.versionId === answer?.id);
  const older = objections.filter((o) => o !== objected);
  const target = <SolutionTarget company={company.id} solution={s.id} revision={s.revision} />;
  const complete = s.gaps.length === 0 && companyGaps.length === 0;
  const unchanged = published !== null && !published.changed;
  const canSubmitNow = s.canSubmit && !submitted && complete && !unchanged;
  const links = canSubmitNow ? await imageLinks(ctx.supabase, s.document.images.map((i) => i.path)) : new Map<string, string>();

  return (
    <SolutionFrame ctx={ctx} page="publish" title="Publish" done={typeof query.done === "string" ? DONE[query.done] : undefined}>
      <section aria-labelledby="status-title" className="mb-10 max-w-prose" data-testid="listing-state">
        <h3 id="status-title" className="mb-2 text-xl font-semibold">
          Where it stands
        </h3>
        {published ? (
          <p className="mb-2">
            <Link href={`/solutions/${published.slug}`}>Version {published.version} is published</Link>, since{" "}
            {formatWhen(published.at)}. {published.changed ? "Your draft or the company profile has changed since. " : ""}
            The marketplace is not open to everyone yet: only companies we have invited and our staff can read it.
          </p>
        ) : (
          <p className="mb-2">Nothing is published.</p>
        )}
        {submitted ? (
          <p className="mb-2">
            Version {submitted.version} is waiting to be checked, since {formatWhen(submitted.at)}.{" "}
            {submitted.changed ? "What you have changed since then is not part of it." : ""}
          </p>
        ) : null}
      </section>

      {answer ? (
        <section aria-labelledby="answer-title" className={`${card} mb-10 max-w-prose`} data-testid="listing-answer">
          <h3 id="answer-title" className="mb-2 text-xl font-semibold">
            {answer.state === "removed"
              ? `We removed version ${answer.version}, on ${formatWhen(answer.at)}`
              : `We asked for changes to version ${answer.version}, on ${formatWhen(answer.at)}`}
          </h3>
          <RefusalText reasons={answer.reasons} note={answer.note} />
          {submitted ? null : objected?.status === "upheld" ? (
            <p>An admin or owner can submit it again.</p>
          ) : (
            <p>Change the draft. An admin or owner can then submit it again.</p>
          )}
          {objected ? (
            <ObjectionText objection={objected} />
          ) : s.canSubmit ? (
            <ObjectionForm version={answer.id} company={company.id} solution={s.id} />
          ) : null}
        </section>
      ) : null}

      {older.length > 0 ? (
        <section aria-labelledby="older-title" className="mb-10 max-w-prose" data-testid="older-objections">
          <h3 id="older-title" className="mb-2 text-xl font-semibold">
            Objections about other versions
          </h3>
          <ul className="grid gap-4">
            {older.map((o) => (
              <li key={o.versionId} className={card}>
                <p>Version {o.version}</p>
                <ObjectionText objection={o} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!s.canSubmit ? (
        <p className="max-w-prose">An admin or owner of {company.name} submits a solution or withdraws a listing.</p>
      ) : submitted ? (
        <section aria-labelledby="cancel-title" className="mb-10 max-w-prose">
          <h3 id="cancel-title" className="mb-2 text-xl font-semibold">
            Take it back
          </h3>
          <p className="mb-4">You can then submit a newer version. {published ? "The published version stays as it is." : ""}</p>
          <ConfirmAction
            action={cancelSubmission}
            title="Take the submission back?"
            body="It leaves the queue and its copy is deleted. Your draft stays."
            confirmLabel="Yes, take it back"
            submitLabel="Take the submission back"
            testId="cancel-submission"
          >
            {target}
            <input type="hidden" name="version" value={submitted.id} />
          </ConfirmAction>
        </section>
      ) : (
        <section aria-labelledby="submit-title" className="mb-10 max-w-prose">
          <h3 id="submit-title" className="mb-2 text-xl font-semibold">
            {published ? "Submit a new version" : "Submit it"}
          </h3>
          {!complete ? (
            <>
              <p className="mb-2">
                Before you can submit it, add {s.gaps.length > 0 ? "what is listed above" : ""}
                {s.gaps.length > 0 && companyGaps.length > 0 ? ", and " : ""}
                {companyGaps.length > 0 ? "to the company profile:" : "."}
              </p>
              {companyGaps.length > 0 ? (
                <ul className="list-disc pl-5" data-testid="company-gaps">
                  {companyGaps.map((g) => (
                    <li key={g}>
                      <Link href={`/workspace/${company.id}`}>{COMPANY_GAPS[g] ?? g}</Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : unchanged ? (
            <p>The draft is the same as what is published.</p>
          ) : (
            <>
              <p className="mb-2">
                We take a copy of everything shown below, as it is now. Nobody can change that copy, and you can go on editing the
                draft. Price, delivery time and production capacity are not part of the copy: an admin can change those at any time,
                and the page shows the newest. Read all of it first.
              </p>
              <p className="mb-4">
                We look the company up in a register, and check that the text is complete, understandable and not misleading. We do
                not test the product, and the published page says that what it contains is your statement. Our evidence reviewers
                check the documents you give for standards and cybersecurity, before or after the listing is published.
              </p>
              <div className={`${card} mb-4`} data-testid="submit-copy">
                <h3 className="mb-2 text-xl font-semibold">{s.document.texts.name}</h3>
                <SolutionView
                  document={s.document}
                  topics={s.options.filter((o) => o.kind === "capability")}
                  securityTopics={s.options.filter((o) => o.kind === "security")}
                  assurance={s.assurance}
                  commercial={s.commercial}
                  links={links}
                />
                <h3 className="mb-2 mt-8 text-xl font-semibold">The company</h3>
                <CompanyText company={s.listing.company} assurance={s.assurance} />
              </div>
              <StudioForm key={contentHash} action={submitSolution} submitLabel="Submit it to be checked" testId="submit-solution">
                {target}
                <input type="hidden" name="hash" value={contentHash} />
                <CheckboxField id="confirm" name="confirm" label={STATEMENT} />
              </StudioForm>
            </>
          )}
        </section>
      )}

      {published && s.canSubmit ? (
        <section aria-labelledby="withdraw-title" className="max-w-prose">
          <h3 id="withdraw-title" className="mb-2 text-xl font-semibold">
            Withdraw the listing
          </h3>
          <p className="mb-4">It disappears at once. Its address stays and says that the listing was withdrawn.</p>
          <ConfirmAction
            action={withdrawSolution}
            title="Withdraw the listing?"
            body="Buyers can no longer read it. A version that is waiting to be checked is taken back as well. To publish it again you have to submit it again."
            confirmLabel="Yes, withdraw it"
            submitLabel="Withdraw the listing"
            submitClassName={dangerButton}
            testId="withdraw-listing"
          >
            {target}
          </ConfirmAction>
        </section>
      ) : null}
    </SolutionFrame>
  );
}
