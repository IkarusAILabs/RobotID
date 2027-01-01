import type { Metadata } from "next";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { notice } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import { formatWhen } from "../../../../lib/learning/checks";
import { MODE_LABELS, parseMarketplaceAdmin, type MarketplaceAdmin } from "../../../../lib/marketplace/mode";
import { MarketplaceModeForm } from "./MarketplaceForms";

export const metadata: Metadata = { title: "Marketplace · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  mode: "Saved. The new setting applies now.",
};

/** /studio/admin/marketplace: admins at aal2 switch the marketplace between off and preview (ADR-018). */
export default async function MarketplaceAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const ctx = await requireStudio("/studio/admin/marketplace", { admin: true });
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Marketplace" />;

  let info: MarketplaceAdmin | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("admin_marketplace");
    if (!error) info = parseMarketplaceAdmin(data);
  } catch {
    info = null;
  }
  const done = typeof params.done === "string" ? DONE[params.done] : undefined;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/admin/marketplace">
      <h1 className="mb-2 text-3xl font-semibold">Marketplace</h1>
      <p className="mb-4 max-w-prose text-ink-secondary">
        The marketplace is being built. This decides who can use the parts that exist. The database enforces it for every
        request, including ones that do not come from this website.
      </p>
      {done ? (
        <p role="status" className={notice} data-testid="marketplace-done">
          {done}
        </p>
      ) : null}
      {!info ? (
        <p role="alert">The setting could not be loaded. Reload the page to try again.</p>
      ) : (
        <section aria-labelledby="mode-title" className="mb-10 max-w-prose">
          <h2 id="mode-title" className="mb-2 text-2xl font-semibold">
            Current setting
          </h2>
          <p className="mb-1 font-medium" data-testid="marketplace-current">
            {MODE_LABELS[info.mode]}
          </p>
          <p className="mb-4 text-sm text-ink-secondary">
            {info.changedAt ? `Set ${formatWhen(info.changedAt)}. ` : ""}
            Reason: {info.reason}
          </p>
          <MarketplaceModeForm current={info.mode} />
          <p className="mt-4 text-sm text-ink-secondary">
            It cannot be opened to everyone yet. Before you invite anyone outside the team, the assessments listed in
            decision record ADR-018 have to be done.
          </p>
        </section>
      )}
    </StudioChrome>
  );
}
