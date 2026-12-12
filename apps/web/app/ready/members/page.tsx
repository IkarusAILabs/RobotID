import type { Metadata } from "next";
import Link from "next/link";
import { EarlyAccessNotice, MembersNotConfigured } from "../../../components/ready/EarlyAccess";
import { notice } from "../../../components/ui-classes";
import { requireMember } from "../../../lib/auth/member";
import { AREA_TEXT } from "../../../lib/readiness/cases";
import { memberHref, parseMemberList } from "../../../lib/readiness/members";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Early access · Be ready", robots: { index: false, follow: false } };

/** Signed-in early access to Home and Conflict readiness content (readiness content policy §9). */
export default async function MembersPage() {
  const ctx = await requireMember("/ready/members");
  if (ctx.kind === "not_configured") return <MembersNotConfigured title="Early access" />;
  const { data, error } = await ctx.supabase.rpc("member_documents");
  const docs = parseMemberList(data);
  const pages = docs.filter((d) => d.kind === "page");
  const cases = docs.filter((d) => d.kind === "case");

  return (
    <div className="max-w-prose">
      <p className="mb-2 text-sm">
        <Link href="/ready">Be ready</Link>
      </p>
      <h1 className="mb-4 text-4xl font-semibold">Early access</h1>
      <EarlyAccessNotice />
      {error ? <p className={`${notice} mt-6`}>The early-access content could not be loaded. Reload the page to try again.</p> : null}
      {!error && docs.length === 0 ? (
        <p className="mt-6" data-testid="members-empty">
          Nothing is available yet. Early-access pages and cases appear here once our editors add them.
        </p>
      ) : null}
      {pages.length > 0 ? (
        <>
          <h2 className="mb-3 mt-8 text-2xl font-semibold">Guides</h2>
          <ul className="space-y-3" data-testid="member-page-list">
            {pages.map((d) => (
              <li key={d.slug}>
                <Link href={memberHref(d)} className="font-semibold">
                  {d.title}
                </Link>
                {d.summary ? `: ${d.summary}` : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {cases.length > 0 ? (
        <>
          <h2 className="mb-3 mt-8 text-2xl font-semibold">Readiness cases</h2>
          <ul className="space-y-3" data-testid="member-case-list">
            {cases.map((c) => (
              <li key={c.slug} className="rounded-lg border border-subtle bg-surface p-4">
                <p className="text-sm text-ink-secondary">
                  {AREA_TEXT[c.area]}
                  {c.minutes ? ` · about ${c.minutes} minutes` : ""}
                </p>
                <h3 className="text-xl font-semibold">
                  <Link href={memberHref(c)}>{c.title}</Link>
                </h3>
                {c.summary ? <p>{c.summary}</p> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
