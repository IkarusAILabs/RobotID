import type { Metadata } from "next";
import Link from "next/link";
import { OpenObjections } from "../../../components/marketplace/ObjectionParts";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { RadioGroup, TextArea } from "../../../components/studio/fields";
import { card, notice, secondaryButton } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { formatWhen } from "../../../lib/learning/checks";
import { parseModeration } from "../../../lib/marketplace/listings";
import { parseOpenObjections, type OpenObjection } from "../../../lib/marketplace/objections";
import { parseReports, REPORT_STATES, reportSubject } from "../../../lib/marketplace/reports";
import { answerReport } from "./actions";

export const metadata: Metadata = { title: "Listings · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  published: "Published.",
  changes: "We have asked for changes. The company sees the reasons and your message in its workspace. The site does not write to it.",
  removed: "The listing is removed. The company sees the reasons and your message.",
  objection: "Your answer is saved. The company finds it on the page Publish of its solution.",
  answered: "Your answer is saved. The person who reported can read it on the site. The site does not write to them.",
};

/** /studio/marketplace: moderators see reports (ADR-023), objections (ADR-024), what companies have submitted and what is published (ADR-022). */
export default async function ModerationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireStudio("/studio/marketplace");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Listings" />;
  let refused = false;
  let lists: ReturnType<typeof parseModeration> = null;
  try {
    const { data, error } = await ctx.supabase.rpc("studio_listings");
    refused = error?.code === "42501";
    lists = error ? null : parseModeration(data);
  } catch {
    lists = null;
  }
  let reports: ReturnType<typeof parseReports> = null;
  if (!refused) {
    try {
      const { data, error } = await ctx.supabase.rpc("studio_reports");
      reports = error ? null : parseReports(data);
    } catch {
      reports = null;
    }
  }
  let objections: OpenObjection[] | null = null;
  if (!refused) {
    try {
      const { data, error } = await ctx.supabase.rpc("studio_objections");
      objections = error ? null : (parseOpenObjections(data)?.filter((o) => o.kind === "listing") ?? null);
    } catch {
      objections = null;
    }
  }
  const done = typeof query.done === "string" ? DONE[query.done] : undefined;
  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/marketplace">
      <h1 className="mb-2 text-3xl font-semibold">Listings</h1>
      {done ? (
        <p role="status" className={notice} data-testid="moderation-done">
          {done}
        </p>
      ) : null}
      {refused ? (
        <p className="max-w-prose" data-testid="moderation-closed">
          This page is for staff with the right “Marketplace moderation”, while the marketplace is switched on. An admin gives
          the right under Staff roles.
        </p>
      ) : !lists ? (
        <p role="alert">The listings could not be loaded. Reload the page to try again.</p>
      ) : (
        <>
          <p className="mb-6 max-w-prose text-ink-secondary">
            Check that the company exists, and that a buyer can understand the listing and is not misled. You do not confirm that
            the product does what it says. Companies you belong to are not shown to you.
          </p>
          <section aria-labelledby="reports-title" className="mb-10 max-w-prose" data-testid="reports">
            <h2 id="reports-title" className="mb-2 text-2xl font-semibold">
              Reports{reports ? ` (${reports.openTotal})` : ""}
            </h2>
            {!reports ? (
              <p role="alert">The reports could not be loaded. Reload the page to try again.</p>
            ) : (
              <>
                {reports.open.length === 0 ? <p>Nothing is open.</p> : null}
                {reports.openTotal > reports.open.length ? (
                  <p className="mb-4">
                    The first {reports.open.length} are shown. Those of people with an account come first, then the oldest.
                  </p>
                ) : null}
                <ul className="grid gap-4">
                  {reports.open.map((r) => (
                    <li key={r.id} className={card}>
                      <h3 className="break-words text-xl font-semibold">
                        {reportSubject(r)}
                      </h3>
                      <p className="text-sm text-ink-secondary">
                        {r.reason}. Sent {formatWhen(r.at)}{r.visitor ? ", without an account" : ""}.
                      </p>
                      <p className="my-2 whitespace-pre-line break-words">{r.details}</p>
                      <p className="mb-2">
                        {r.enquiry && !r.readable ? (
                          "The enquiry has been deleted with the buyer's account."
                        ) : r.enquiry ? (
                          // Opening it is logged, so nothing may load it ahead of the click.
                          <Link href={`/studio/marketplace/enquiry/${r.id}`} prefetch={false}>
                            Read the enquiry. It is logged that you did
                          </Link>
                        ) : r.versionId ? (
                          <Link href={`/studio/marketplace/${r.versionId}`}>Open the listing, to read or remove it</Link>
                        ) : r.solution ? (
                          "The version that was reported is no longer published."
                        ) : (
                          "You cannot open a company's drafts. An admin can suspend the company."
                        )}
                      </p>
                      <StudioForm action={answerReport} submitLabel="Save the answer" submitClassName={secondaryButton}>
                        <input type="hidden" name="report" value={r.id} />
                        <RadioGroup
                          id={`acted-${r.id}`}
                          name="acted"
                          legend="What came of it"
                          options={[
                            { value: "yes", label: "We have acted on it" },
                            { value: "no", label: "Nothing had to change" },
                          ]}
                        />
                        <TextArea
                          id={`answer-${r.id}`}
                          name="answer"
                          label="Answer to the person who reported"
                          hint="Say what you decided and why. Act first: this only records the answer. 10 to 1,000 characters."
                          rows={3}
                        />
                      </StudioForm>
                    </li>
                  ))}
                </ul>
                {reports.closed.length > 0 ? (
                  <details className="mt-4">
                    <summary className="cursor-pointer py-2">Answered lately ({reports.closed.length})</summary>
                    <ul className="grid gap-4">
                      {reports.closed.map((r) => (
                        <li key={r.id} className={card}>
                          <p className="break-words font-medium">{reportSubject(r)}</p>
                          <p className="text-sm text-ink-secondary">
                            {r.reason}. {REPORT_STATES[r.status] ?? "Answered"}, {formatWhen(r.at)}.
                          </p>
                          <p className="mt-2 whitespace-pre-line break-words">{r.answer}</p>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </>
            )}
          </section>
          <OpenObjections
            objections={objections}
            hint="Read the listing again, as if nobody had decided yet. Your answer publishes nothing: the company can submit the solution again, and it is then checked as usual."
          />
          <section aria-labelledby="waiting-title" className="mb-10">
            <h2 id="waiting-title" className="mb-4 text-2xl font-semibold">
              Waiting ({lists.waiting.length})
            </h2>
            {lists.waiting.length === 0 ? <p>Nothing is waiting.</p> : null}
            <ul className="grid max-w-prose gap-4" data-testid="listings-waiting">
              {lists.waiting.map((l) => (
                <li key={l.id} className={card}>
                  <h3 className="break-words text-xl font-semibold">
                    <Link href={`/studio/marketplace/${l.id}`}>{l.name}</Link>
                  </h3>
                  <p>
                    {l.company}, version {l.version}
                  </p>
                  <p className="text-sm text-ink-secondary">
                    Submitted {formatWhen(l.at)}. Company {l.companyChecked ? "checked" : "not checked yet"}.
                  </p>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="published-title">
            <h2 id="published-title" className="mb-4 text-2xl font-semibold">
              Published ({lists.published.length})
            </h2>
            {lists.published.length === 0 ? <p>Nothing is published.</p> : null}
            <ul className="grid max-w-prose gap-4" data-testid="listings-published">
              {lists.published.map((l) => (
                <li key={l.id} className={card}>
                  <h3 className="break-words text-xl font-semibold">
                    <Link href={`/studio/marketplace/${l.id}`}>{l.name}</Link>
                  </h3>
                  <p>
                    {l.company}, version {l.version}
                  </p>
                  <p className="text-sm text-ink-secondary">Published {formatWhen(l.at)}</p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </StudioChrome>
  );
}
