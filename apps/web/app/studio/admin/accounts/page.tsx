import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { card, notice, secondaryButton, textInput } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import { formatWhen } from "../../../../lib/learning/checks";
import {
  CHANNEL_LABELS,
  IDENTITY_LABELS,
  IDENTITY_METHODS,
  KIND_LABELS,
  RESPONSE_CHANNELS,
  STATUS_LABELS,
  historyText,
  nextStatuses,
  parseQueue,
  queueTab,
  rowFlags,
  type QueueRow,
  type QueueTab,
} from "../../../../lib/privacy/queue";
import { EraseOnRequestButton, UnderageRemovalForm } from "./AccountForms";
import { handleRequest, logRequest, updateRequest } from "./actions";

export const metadata: Metadata = { title: "Accounts and data rights · Studio", robots: { index: false, follow: false } };

const TABS: { tab: QueueTab; label: string }[] = [
  { tab: "complaints", label: "Complaints" },
  { tab: "requests", label: "Rights requests" },
  { tab: "underage", label: "Underage accounts" },
];

const DONE: Record<string, string> = {
  logged: "Logged.",
  updated: "Saved.",
  erased: "The account has been erased and the request closed.",
  removed: "The account has been removed. Only an anonymous count is kept.",
};

/**
 * ST-16 /studio/admin/accounts (AUTH-08, AUTH-05): admins at aal2. Complaints and rights requests
 * with their statutory deadlines; underage removal. Learners' answers are never shown here.
 */
export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; done?: string; ref?: string; closed?: string }>;
}) {
  const params = await searchParams;
  const ctx = await requireStudio("/studio/admin/accounts", { admin: true });
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Accounts and data rights" />;
  const tab = queueTab(params.tab);
  const includeClosed = params.closed === "1";

  let rows: QueueRow[] = [];
  let failed = false;
  if (tab !== "underage") {
    const { data, error } = await ctx.supabase.rpc("admin_dp_requests", { p_queue: tab, p_include_closed: includeClosed });
    const parsed = error ? null : parseQueue(data);
    failed = parsed === null;
    rows = parsed ?? [];
  }
  const ref = typeof params.ref === "string" && /^DP-[0-9A-F]{12}$/.test(params.ref) ? params.ref : null;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/admin/accounts">
      <h1 className="mb-2 text-3xl font-semibold">Accounts and data rights</h1>
      <p className="mb-4 max-w-prose text-ink-secondary">
        Complaints must be acknowledged within 30 days of receipt and answered without undue delay. Rights requests are
        due within one month; an extension needs a reason. Every change is logged without the complaint text.
      </p>
      <nav aria-label="Queues" className="mb-6">
        <ul className="flex flex-wrap gap-4">
          {TABS.map((t) => (
            <li key={t.tab}>
              <Link href={`/studio/admin/accounts?tab=${t.tab}`} aria-current={t.tab === tab ? "page" : undefined}
                className="font-medium">
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {params.done && DONE[params.done] ? (
        <p role="status" className={notice} data-testid="accounts-done">
          {DONE[params.done]} {ref ? <>Reference {ref}.</> : null}
        </p>
      ) : null}

      {tab === "underage" ? (
        <section aria-labelledby="underage-title" className="max-w-2xl">
          <h2 id="underage-title" className="mb-2 text-2xl font-semibold">
            Remove an underage account
          </h2>
          <p className="mb-4 text-ink-secondary">
            Once an account is identified as belonging to someone under 18, it is erased immediately with no grace
            window (#DL165). Follow the underage-removal procedure before you act.
          </p>
          <UnderageRemovalForm />
        </section>
      ) : (
        <>
          <section aria-labelledby="queue-title" className="mb-10">
            <h2 id="queue-title" className="mb-2 text-2xl font-semibold">
              {tab === "complaints" ? "Complaints" : "Rights requests"} ({rows.length})
            </h2>
            <p className="mb-4">
              {includeClosed ? (
                <Link href={`/studio/admin/accounts?tab=${tab}`}>Show open only</Link>
              ) : (
                <Link href={`/studio/admin/accounts?tab=${tab}&closed=1`}>Also show those closed in the last 90 days</Link>
              )}
            </p>
            {failed ? <p className={notice}>The queue could not be loaded. Reload the page to try again.</p> : null}
            {!failed && rows.length === 0 ? <p>Nothing is waiting.</p> : null}
            <ul className="grid gap-4" data-testid="dp-queue">
              {rows.map((r) => (
                <QueueItem key={r.id} row={r} tab={tab} />
              ))}
            </ul>
          </section>
          <LogForm />
        </>
      )}
    </StudioChrome>
  );
}

function QueueItem({ row: r, tab }: { row: QueueRow; tab: QueueTab }) {
  const flags = rowFlags(r);
  return (
    <li className={card} data-testid={`dp-${r.reference}`}>
      <p className="text-sm text-ink-secondary">
        {KIND_LABELS[r.kind] ?? r.kind} · {CHANNEL_LABELS[r.channel] ?? r.channel} · received {formatWhen(r.requested_at)}
      </p>
      <h3 className="text-lg font-semibold">
        {r.reference} · {STATUS_LABELS[r.status]}
      </h3>
      {flags.length > 0 ? (
        <p className="font-semibold text-error" data-testid="dp-flags">
          {flags.join(" · ")}
        </p>
      ) : null}
      <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
        {r.acknowledge_by ? (
          <>
            <dt className="font-medium">Acknowledge by</dt>
            <dd>{r.acknowledged_at ? `Acknowledged ${formatWhen(r.acknowledged_at)}` : formatWhen(r.acknowledge_by)}</dd>
          </>
        ) : null}
        <dt className="font-medium">Due by</dt>
        <dd>
          {formatWhen(r.due_by)}
          {r.extended_until ? ` (extended: ${r.extension_reason ?? ""})` : ""}
        </dd>
        <dt className="font-medium">Account</dt>
        <dd>
          {r.has_account ? "Linked to an account" : "No account linked"}
          {r.account_pending_deletion ? " (already in the deletion grace window)" : ""}
        </dd>
        <dt className="font-medium">Identity</dt>
        <dd data-testid="dp-identity">
          {IDENTITY_LABELS[r.identity_status]}
          {r.identity_method ? `: ${(IDENTITY_METHODS[r.identity_method] ?? r.identity_method).toLowerCase()}` : ""}
        </dd>
        <dt className="font-medium">Dealt with by</dt>
        <dd data-testid="dp-owner">{r.mine ? "You" : (r.owner_email ?? "Nobody yet")}</dd>
        {r.response_channel ? (
          <>
            <dt className="font-medium">Answer sent</dt>
            <dd>{RESPONSE_CHANNELS[r.response_channel] ?? r.response_channel}</dd>
          </>
        ) : null}
        {r.contact_email ? (
          <>
            <dt className="font-medium">Reply to</dt>
            <dd>{r.contact_email}</dd>
          </>
        ) : null}
        {r.outcome_note ? (
          <>
            <dt className="font-medium">Outcome</dt>
            <dd>{r.outcome_note}</dd>
          </>
        ) : null}
      </dl>
      {r.details ? (
        <blockquote className="mt-3 whitespace-pre-wrap border-l-4 border-subtle pl-3" data-testid="dp-details">
          {r.details}
        </blockquote>
      ) : null}

      {r.history.length > 0 ? (
        <details className="mt-3">
          <summary>History ({r.history.length})</summary>
          <ol className="mt-2 list-decimal pl-6" data-testid="dp-history">
            {r.history.map((h, i) => (
              <li key={i}>
                {formatWhen(h.at)}: {historyText(h)}
                {h.by ? ` (${h.by})` : ""}
              </li>
            ))}
          </ol>
        </details>
      ) : null}

      {r.status !== "closed" ? (
        <StudioForm action={handleRequest} submitLabel="Save owner and identity" submitClassName={secondaryButton} className="mt-4"
          testId={`handle-${r.reference}`}>
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="tab" value={tab} />
          <div className="mb-3 flex flex-col">
            <label htmlFor={`owner-${r.id}`} className="mb-1 font-medium">
              Who deals with it
            </label>
            <select id={`owner-${r.id}`} name="owner" defaultValue="" className={textInput}>
              <option value="">No change</option>
              <option value="me">Me</option>
              <option value="nobody">Nobody</option>
            </select>
          </div>
          <div className="mb-3 flex flex-col">
            <label htmlFor={`identity-${r.id}`} className="mb-1 font-medium">
              Identity check
            </label>
            <select id={`identity-${r.id}`} name="identity" defaultValue={r.identity_status} className={textInput}>
              {Object.entries(IDENTITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-3 flex flex-col">
            <label htmlFor={`method-${r.id}`} className="mb-1 font-medium">
              How it was confirmed
            </label>
            <select id={`method-${r.id}`} name="method" defaultValue={r.identity_method ?? ""} className={textInput}>
              <option value="">Not confirmed</option>
              {Object.entries(IDENTITY_METHODS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </StudioForm>
      ) : null}
      {r.status !== "closed" ? (
        <StudioForm action={updateRequest} submitLabel="Save" submitClassName={secondaryButton} className="mt-4"
          testId={`update-${r.reference}`}>
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="tab" value={tab} />
          <div className="mb-3 flex flex-col">
            <label htmlFor={`status-${r.id}`} className="mb-1 font-medium">
              Status
            </label>
            <select id={`status-${r.id}`} name="status" defaultValue={r.status} className={textInput}>
              {nextStatuses(r.status).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="mb-3 flex flex-col">
            <label htmlFor={`outcome-${r.id}`} className="mb-1 font-medium">
              Outcome (needed to mark it responded or closed)
            </label>
            <textarea id={`outcome-${r.id}`} name="outcome" rows={2} maxLength={2000} defaultValue={r.outcome_note ?? ""}
              className="w-full max-w-2xl rounded border-2 border-control bg-surface p-2 text-ink" />
          </div>
          <div className="mb-3 flex flex-col">
            <label htmlFor={`channel-${r.id}`} className="mb-1 font-medium">
              How the answer was sent (needed to mark it responded or closed)
            </label>
            <select id={`channel-${r.id}`} name="response_channel" defaultValue={r.response_channel ?? ""} className={textInput}>
              <option value="">Not sent yet</option>
              {Object.entries(RESPONSE_CHANNELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {r.kind !== "complaint" ? (
            <details className="mb-3">
              <summary>Extend the deadline</summary>
              <div className="mt-2 flex flex-col">
                <label htmlFor={`extended-${r.id}`} className="mb-1 font-medium">
                  New deadline
                </label>
                <input id={`extended-${r.id}`} name="extended_until" type="date" className={textInput} />
                <label htmlFor={`reason-${r.id}`} className="mb-1 mt-2 font-medium">
                  Reason (shown to the person in our reply)
                </label>
                <input id={`reason-${r.id}`} name="extension_reason" type="text" className={textInput} />
              </div>
            </details>
          ) : null}
        </StudioForm>
      ) : null}
      {r.kind === "erasure" && r.status !== "closed" && r.has_account ? (
        <EraseOnRequestButton id={r.id} reference={r.reference} />
      ) : null}
    </li>
  );
}

function LogForm() {
  return (
    <section aria-labelledby="log-title" className="max-w-2xl">
      <h2 id="log-title" className="mb-2 text-2xl font-semibold">
        Log a request received by email or post
      </h2>
      <p className="mb-4 text-ink-secondary">
        Deadlines run from the day it arrived. Do not store copies of identity documents here or anywhere else.
      </p>
      <StudioForm action={logRequest} submitLabel="Log it" testId="log-request-form">
        <div className="mb-3 flex flex-col">
          <label htmlFor="log-kind" className="mb-1 font-medium">Kind</label>
          <select id="log-kind" name="kind" defaultValue="complaint" className={textInput}>
            {Object.entries(KIND_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="mb-3 flex flex-col">
          <label htmlFor="log-channel" className="mb-1 font-medium">Arrived by</label>
          <select id="log-channel" name="channel" defaultValue="email" className={textInput}>
            <option value="email">Email</option>
            <option value="post">Post</option>
          </select>
        </div>
        <div className="mb-3 flex flex-col">
          <label htmlFor="log-received" className="mb-1 font-medium">Date received</label>
          <input id="log-received" name="received_on" type="date" className={textInput} />
        </div>
        <div className="mb-3 flex flex-col">
          <label htmlFor="log-details" className="mb-1 font-medium">What they say (complaints, corrections, limits and objections only)</label>
          <textarea id="log-details" name="details" rows={3} maxLength={4000}
            className="w-full max-w-2xl rounded border-2 border-control bg-surface p-2 text-ink" />
        </div>
        <div className="mb-3 flex flex-col">
          <label htmlFor="log-contact" className="mb-1 font-medium">Reply address (optional)</label>
          <input id="log-contact" name="contact_email" type="email" className={textInput} />
        </div>
        <div className="mb-3 flex flex-col">
          <label htmlFor="log-account" className="mb-1 font-medium">Email of the account it concerns (optional)</label>
          <input id="log-account" name="account_email" type="email" className={textInput} />
        </div>
      </StudioForm>
    </section>
  );
}
