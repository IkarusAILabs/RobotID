import Link from "next/link";
import type { ReactNode } from "react";
import { ROLE_LABELS, type StaffRole } from "../../lib/auth/staff";
import { SignOutButton } from "../auth/SignOutButton";
import { notice } from "../ui-classes";

export type StudioPath =
  | "/studio"
  | "/studio/entities"
  | "/studio/sources"
  | "/studio/capabilities"
  | "/studio/reports"
  | "/studio/drafts"
  | "/studio/lessons"
  | "/studio/checks"
  | "/studio/cases"
  | "/studio/concepts"
  | "/studio/models"
  | "/studio/marketplace"
  | "/studio/admin/roles"
  | "/studio/admin/accounts"
  | "/studio/admin/registration"
  | "/studio/admin/marketplace"
  | "/studio/admin/retention"
  | "/studio/guide";

/** Studio sub-navigation and identity line. Only links to pages that exist. */
export function StudioChrome({
  role,
  admin,
  email,
  current,
  children,
}: {
  role: StaffRole;
  admin: boolean;
  email: string | null;
  current: StudioPath;
  children: ReactNode;
}) {
  const links: { href: StudioPath; label: string }[] = [
    { href: "/studio", label: "Dashboard" },
    { href: "/studio/entities", label: "Profiles" },
    { href: "/studio/sources", label: "Sources" },
    { href: "/studio/capabilities", label: "Capability classes" },
    { href: "/studio/reports", label: "Error reports" },
    { href: "/studio/drafts", label: "Early access" },
    { href: "/studio/lessons", label: "Lesson checks" },
    { href: "/studio/checks", label: "Assessed checks" },
    { href: "/studio/cases", label: "Case studies" },
    { href: "/studio/concepts", label: "Concepts" },
    { href: "/studio/models", label: "3D models" },
    // Only for moderators, who reach it from the dashboard.
    ...(current === "/studio/marketplace" ? [{ href: "/studio/marketplace" as const, label: "Listings" }] : []),
    ...(admin
      ? [
          { href: "/studio/admin/roles" as const, label: "Staff roles" },
          { href: "/studio/admin/accounts" as const, label: "Accounts and data rights" },
          { href: "/studio/admin/registration" as const, label: "Registration" },
          { href: "/studio/admin/marketplace" as const, label: "Marketplace" },
          { href: "/studio/admin/retention" as const, label: "Data retention" },
        ]
      : []),
    { href: "/studio/guide", label: "Staff guide" },
  ];
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-4">
        <nav aria-label="Studio">
          <ul className="flex flex-wrap gap-4">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={current === l.href ? "page" : undefined} className="font-medium">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <span>
            {email ?? "Signed in"} · {ROLE_LABELS[role]}
          </span>
          <SignOutButton />
        </div>
      </div>
      {children}
    </div>
  );
}

export function StudioNotConfigured({ title }: { title: string }) {
  return (
    <div className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-4">{title}</h1>
      <p className={notice} data-testid="service-not-configured">
        <strong>Service not configured.</strong> This environment has no account service, so the
        Studio is not available here.
      </p>
    </div>
  );
}
