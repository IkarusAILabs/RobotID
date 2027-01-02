import Link from "next/link";
import type { ReactNode } from "react";
import { ROLE_LABELS, type CompanyLink } from "../../lib/marketplace/workspace";
import { SignOutButton } from "../auth/SignOutButton";
import { notice } from "../ui-classes";

/** The workspace frame: every company the person belongs to, and the pages of the open one. */
export function WorkspaceChrome({
  email,
  companies,
  company,
  page,
  children,
}: {
  email: string | null;
  companies: readonly CompanyLink[];
  /** The company that is open, if any. */
  company?: CompanyLink;
  page?: "profile" | "solutions" | "evidence" | "enquiries" | "members" | "report";
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-subtle pb-4">
        <nav aria-label="Your companies">
          <ul className="flex flex-wrap gap-4">
            <li>
              <Link href="/workspace" aria-current={company ? undefined : "page"} className="font-medium">
                Overview
              </Link>
            </li>
            {companies
              .filter((c) => c.active)
              .map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/workspace/${c.id}`}
                    aria-current={c.id === company?.id ? "true" : undefined}
                    className="break-words font-medium"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <span className="break-all">
            {email ?? "Signed in"}
            {company ? ` · ${ROLE_LABELS[company.role]}` : ""}
          </span>
          <SignOutButton />
        </div>
      </div>
      {company ? (
        <nav aria-label="This company" className="mb-6">
          <ul className="flex flex-wrap gap-4">
            <li>
              <Link href={`/workspace/${company.id}`} aria-current={page === "profile" ? "page" : undefined}>
                Profile
              </Link>
            </li>
            <li>
              <Link href={`/workspace/${company.id}/solutions`} aria-current={page === "solutions" ? "true" : undefined}>
                Solutions
              </Link>
            </li>
            <li>
              <Link href={`/workspace/${company.id}/evidence`} aria-current={page === "evidence" ? "page" : undefined}>
                Evidence
              </Link>
            </li>
            {company.role === "contributor" ? null : (
              <li>
                <Link href={`/workspace/${company.id}/enquiries`} aria-current={page === "enquiries" ? "true" : undefined}>
                  Enquiries{company.newEnquiries ? ` (${company.newEnquiries} new)` : ""}
                </Link>
              </li>
            )}
            <li>
              <Link href={`/workspace/${company.id}/members`} aria-current={page === "members" ? "page" : undefined}>
                Members
              </Link>
            </li>
            <li>
              <Link href={`/workspace/${company.id}/report`} aria-current={page === "report" ? "page" : undefined}>
                Report a problem
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
      {children}
    </div>
  );
}

/** Shown when there is no account service, or when it did not answer. */
export function WorkspaceUnavailable({ kind, title = "Company workspace" }: { kind: "not_configured" | "failed" | "busy"; title?: string }) {
  return (
    <div className="max-w-prose">
      <h1 className="mb-4 text-3xl font-semibold">{title}</h1>
      {kind === "not_configured" ? (
        <p className={notice} data-testid="service-not-configured">
          <strong>Service not configured.</strong> This environment has no account service, so there are no companies here.
        </p>
      ) : kind === "busy" ? (
        <p role="alert" data-testid="too-many-searches">
          There have been many searches from your network in the last minute. Wait a minute, then reload this page.
        </p>
      ) : (
        <p role="alert">This page could not be loaded. Reload it to try again.</p>
      )}
    </div>
  );
}
