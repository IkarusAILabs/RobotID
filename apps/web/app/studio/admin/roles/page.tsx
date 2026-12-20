import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { requireStudio } from "../../../../lib/auth/studio";
import { CAPABILITY_LABELS, ROLE_LABELS, parseStaffDirectory } from "../../../../lib/auth/staff";
import { GrantRoleForm, RevokeRoleButton } from "./RoleForms";

export const metadata: Metadata = {
  title: "Staff roles",
  robots: { index: false, follow: false },
};

const DONE_MESSAGES: Record<string, string> = {
  granted: "Role saved.",
  revoked: "Role revoked.",
};

/**
 * ST-15 /studio/admin/roles (AUTH-04): admins at aal2 only. Lists current staff and lets an
 * admin grant, change or revoke roles. All rules are enforced by the database functions.
 */
export default async function StaffRolesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const ctx = await requireStudio("/studio/admin/roles", { admin: true });
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Staff roles" />;

  const { data: ownUser } = await ctx.supabase.auth.getUser();
  const selfId = ownUser?.user?.id ?? null;

  let loadFailed = false;
  let staff = parseStaffDirectory([]);
  try {
    const { data, error } = await ctx.supabase.rpc("staff_directory");
    if (error) loadFailed = true;
    else staff = parseStaffDirectory(data as unknown);
  } catch {
    loadFailed = true;
  }

  const done = typeof params.done === "string" ? DONE_MESSAGES[params.done] : undefined;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/admin/roles">
      <h1 className="text-3xl font-semibold mb-2">Staff roles</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Roles are editor, senior editor and admin, plus capability flags. You cannot change your
        own role, and there must always be one admin. Every change is logged.
      </p>
      <p className="mb-6 max-w-prose" data-testid="roles-guide-link">
        After you give someone a role, send them the link to the{" "}
        <Link href="/studio/guide">staff guide</Link>. It takes them from their first sign-in to
        their first reviewed profile.
      </p>
      <p role="status" className="mb-4 font-medium text-success" data-testid="roles-status">
        {done ?? ""}
      </p>

      <section aria-labelledby="staff-list-title" className="mb-10">
        <h2 id="staff-list-title" className="text-2xl font-semibold mb-3">
          Current staff
        </h2>
        {loadFailed ? (
          <p role="alert">The staff list could not be loaded. Reload the page to try again.</p>
        ) : staff.length === 0 ? (
          <p>No staff roles are active.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Current staff and their roles</caption>
              <thead>
                <tr className="border-b border-subtle">
                  <th scope="col" className="py-2 pr-4">Email</th>
                  <th scope="col" className="py-2 pr-4">Role</th>
                  <th scope="col" className="py-2 pr-4">Capabilities</th>
                  <th scope="col" className="py-2 pr-4">Authenticator app</th>
                  <th scope="col" className="py-2 pr-4">Granted</th>
                  <th scope="col" className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((s) => (
                  <tr key={s.userId} className="border-b border-subtle align-top">
                    <td className="py-2 pr-4 break-all">{s.email ?? "(no email)"}</td>
                    <td className="py-2 pr-4">{ROLE_LABELS[s.role]}</td>
                    <td className="py-2 pr-4">
                      {s.capabilities.length > 0 ? s.capabilities.map((c) => CAPABILITY_LABELS[c]).join(", ") : "None"}
                    </td>
                    <td className="py-2 pr-4">
                      {s.mfaEnrolled === null ? "Unknown" : s.mfaEnrolled ? "Set up" : "Not set up"}
                    </td>
                    <td className="py-2 pr-4">{s.grantedAt ? s.grantedAt.slice(0, 10) : ""}</td>
                    <td className="py-2">
                      {s.userId === selfId ? (
                        <span className="text-ink-secondary">You</span>
                      ) : (
                        <RevokeRoleButton
                          userId={s.userId}
                          email={s.email ?? "this person"}
                          role={ROLE_LABELS[s.role].toLowerCase()}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="grant-title" className="max-w-prose">
        <h2 id="grant-title" className="text-2xl font-semibold mb-3">
          Grant or change a role
        </h2>
        <p className="mb-4 text-ink-secondary">
          The person must already have an account. They will need to set up an authenticator
          app before they can open the Studio.
        </p>
        <GrantRoleForm />
      </section>
    </StudioChrome>
  );
}
