import type { Metadata } from "next";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { card, notice } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import { formatWhen } from "../../../../lib/learning/checks";
import { needsAttention, parseRetention, type Retention } from "../../../../lib/ops/retention";
import { ApproveForm, PeriodsForm, SwitchOffForm, SwitchOnForm } from "./RetentionForms";

export const metadata: Metadata = { title: "Data retention · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  periods: "Saved. These periods need an approval, so the clean-up is off.",
  approved: "The approval is recorded. The clean-up is not switched on by this.",
  on: "The clean-up is on. It runs every day at 04:17 UTC.",
  off: "The clean-up is off. Nothing is removed until it is switched on again.",
};

/** /studio/admin/retention: admins at aal2 see late deletions, and decide how long data is kept. */
export default async function RetentionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const ctx = await requireStudio("/studio/admin/retention", { admin: true });
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Data retention" />;

  let info: Retention | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("admin_retention");
    if (!error) info = parseRetention(data);
  } catch {
    info = null;
  }
  const done = typeof params.done === "string" ? DONE[params.done] : undefined;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/admin/retention">
      <h1 className="mb-2 text-3xl font-semibold">Data retention</h1>
      <p className="mb-4 max-w-prose text-ink-secondary">
        Whether account deletions finish, and how long other data is kept. Every change is logged with your reason.
      </p>
      {done ? (
        <p role="status" className={notice} data-testid="retention-done">
          {done}
        </p>
      ) : null}
      {!info ? (
        <p role="alert">The settings could not be loaded. Reload the page to try again.</p>
      ) : (
        <>
          <section aria-labelledby="health-title" className="mb-10 max-w-prose">
            <h2 id="health-title" className="mb-2 text-2xl font-semibold">
              Deletions
            </h2>
            <p className="mb-3 font-medium" data-testid="retention-health">
              {needsAttention(info) ? "Something needs attention." : "Everything that should be gone is gone."}
            </p>
            {info.problems.length > 0 ? (
              <ul className="mb-3 list-disc pl-6">
                {info.problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ) : null}
            <ul className="grid gap-3">
              {info.jobs.map((j) => (
                <li key={j.label} className={card}>
                  <p className="font-medium">{j.label}</p>
                  <p className="text-sm text-ink-secondary">
                    {j.stateLabel}. {j.lastRun ? `Last run ${formatWhen(j.lastRun)}.` : "No run is recorded."}
                    {j.error ? ` ${j.error}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="clean-up-title" className="mb-10 max-w-prose">
            <h2 id="clean-up-title" className="mb-2 text-2xl font-semibold">
              Clean-up of old data
            </h2>
            <p className="mb-1 font-medium" data-testid="retention-current">
              {info.enabled ? "On" : "Off: nothing is removed"}
            </p>
            <p className="mb-1" data-testid="retention-approval">
              {info.approvedBy
                ? `Periods approved by ${info.approvedBy}, ${info.approvedOn ?? "date not recorded"}.`
                : "The periods are proposals. Nobody has approved them."}
            </p>
            <p className="mb-4 text-sm text-ink-secondary">Last reason given: {info.reason}</p>
            {info.enabled ? (
              <SwitchOffForm />
            ) : info.approvedBy ? (
              <SwitchOnForm waiting={info.kinds.reduce((n, k) => n + (k.waiting ?? 0), 0)} />
            ) : (
              <>
                <p className="mb-4">
                  Record an approval only after someone with the authority to decide has given it. The clean-up can be
                  switched on after that.
                </p>
                <ApproveForm />
              </>
            )}
          </section>
          <section aria-labelledby="periods-title" className="max-w-prose">
            <h2 id="periods-title" className="mb-2 text-2xl font-semibold">
              Periods
            </h2>
            <p className="mb-4">
              Open reports, requests and complaints are never removed. Saving withdraws the approval and switches the
              clean-up off.
            </p>
            <PeriodsForm kinds={info.kinds} />
          </section>
        </>
      )}
    </StudioChrome>
  );
}
