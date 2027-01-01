"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { AppShell, brand, type NavItem, type ShellLinkProps } from "@platform/ui";
import { accountActions, hasSessionCookie, parseAccountStatus, type AccountStatus } from "../lib/auth/account-nav";

// Loaded when the reader opens the search, so it adds nothing to the first load of any page.
const RobotSearch = dynamic(() => import("./universe/RobotSearch").then((m) => m.RobotSearch), {
  ssr: false,
  loading: () => <p>Opening the search…</p>,
});

/**
 * Primary destinations (immersive_redesign.md §3). Only places that exist; account actions are
 * a separate group so the destinations read as places. Methods stays in the footer trust links.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/universe", label: "Robotics Universe" },
  { href: "/explore", label: "Explore" },
  { href: "/ready", label: "Readiness Academy" },
  { href: "/dreams-nightmares", label: brand.dnModuleName },
  { href: "/ready/cases", label: "Case Studies" },
  { href: "/journey", label: "My Journey" },
];

/** The same once the marketplace is open to everyone (ADR-029). What we wrote before moves to the footer, at the same addresses. */
export const MARKET_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/solutions", label: "Solutions" },
  { href: "/solutions/industries", label: "Industries" },
  { href: "/trust", label: "Trust and assurance" },
  { href: "/observatory", label: "Market intelligence" },
  { href: "/solutions/for-developers", label: "For developers" },
];
const MORE_ITEMS: readonly NavItem[] = NAV_ITEMS.filter((i) => i.href !== "/");
const MARKET_NOTES = [
  "Companies write their own listings. We do not test, certify or approve products.",
  `${brand.productName} is not affiliated with or endorsed by the companies listed or the manufacturers profiled.`,
  "Every claim in our own robot profiles is dated, and re-verified on a published schedule.",
] as const;

// The server's answer about this browser's session (see lib/auth/account-nav.ts). Kept outside
// React so every page shares one request; null until it arrives.
let status: AccountStatus | null = null;
let requested = false;
const listeners = new Set<() => void>();

function subscribeStatus(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

function setStatus(next: AccountStatus | null) {
  status = next;
  for (const l of listeners) l();
}

function requestStatus() {
  if (requested) return;
  requested = true;
  fetch("/auth/status", { cache: "no-store", credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    .then((body: unknown) => setStatus(parseAccountStatus(body)))
    .catch(() => setStatus(null));
}

function forgetStatus() {
  requested = false;
  if (status !== null) setStatus(null);
}

const noSubscribe = () => () => {};

/** Account links for this browser: signed-out links until a session cookie is seen. */
function useAccountActions(pathname: string): readonly NavItem[] {
  // Read on every render (each navigation re-renders the shell), so signing in or out shows
  // on the next page without a reload.
  const hasCookie = useSyncExternalStore(noSubscribe, () => hasSessionCookie(document.cookie), () => false);
  const server = useSyncExternalStore(subscribeStatus, () => status, () => null);

  useEffect(() => {
    if (hasCookie) requestStatus();
    else forgetStatus();
  }, [hasCookie, pathname]);

  // No session cookie means signed out, whatever an earlier answer said.
  if (!hasCookie) return accountActions({ signedIn: false, staff: false });
  return accountActions(server ?? { signedIn: true, staff: false });
}

function NextAnchor({ href, className, children, ...rest }: ShellLinkProps) {
  return (
    <Link href={href} className={className} aria-current={rest["aria-current"]}>
      {children}
    </Link>
  );
}

/**
 * Client wrapper so the shell can mark the current page with aria-current. On narrow screens
 * the primary navigation is folded behind a Menu button (server HTML too, so nothing jumps; with JavaScript
 * off, CSS shows the whole list), and it closes again whenever the page changes.
 */
export function ShellWithPath({ marketplace = false, children }: { marketplace?: boolean; children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  // Rendered collapsed from the server so the page does not jump when JavaScript arrives
  // (PERF-01 CLS). With JavaScript off, CSS (@media (scripting: none)) shows the full list.
  const navMenu = { open, onToggle: () => setOpenOn(open ? null : pathname) };
  const [searchOn, setSearchOn] = useState<string | null>(null);
  const searchOpen = searchOn === pathname;
  const search = {
    open: searchOpen,
    onToggle: () => setSearchOn(searchOpen ? null : pathname),
    panel: (
      <RobotSearch
        label="Search robots"
        autoFocus
        className="max-w-2xl"
        onDone={(reason) => {
          setSearchOn(null);
          // The text box is about to go: put the focus back on the button that opened it.
          if (reason === "escape") document.getElementById("site-search-toggle")?.focus();
        }}
      />
    ),
  };
  const actionItems = useAccountActions(pathname);
  return (
    <AppShell
      navItems={marketplace ? MARKET_ITEMS : NAV_ITEMS}
      actionItems={actionItems}
      currentPath={pathname || undefined}
      linkAs={NextAnchor}
      navMenu={navMenu}
      // It finds robot profiles, not solutions, so beside a marketplace it would mislead.
      search={marketplace ? undefined : search}
      moreItems={marketplace ? MORE_ITEMS : undefined}
      notes={marketplace ? MARKET_NOTES : undefined}
    >
      {children}
    </AppShell>
  );
}
