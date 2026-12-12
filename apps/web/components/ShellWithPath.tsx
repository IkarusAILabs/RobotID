"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { AppShell, type NavItem, type ShellLinkProps } from "@platform/ui";

/** Primary navigation: only destinations that exist in this slice (screen_map.md §2.1). */
const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/ready", label: "Be ready" },
  { href: "/universe", label: "Robotics Universe" },
  { href: "/methods", label: "Methods" },
  { href: "/auth/sign-up", label: "Create account" },
  { href: "/auth/sign-in", label: "Sign in" },
];

function NextAnchor({ href, className, children, ...rest }: ShellLinkProps) {
  return (
    <Link href={href} className={className} aria-current={rest["aria-current"]}>
      {children}
    </Link>
  );
}

const noSubscription = () => () => undefined;

/**
 * Client wrapper so the shell can mark the current page with aria-current. On narrow screens
 * the primary navigation folds behind a Menu button once scripts run (server HTML keeps it
 * open), and it closes again whenever the page changes.
 */
export function ShellWithPath({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const navMenu = hydrated ? { open, onToggle: () => setOpenOn(open ? null : pathname) } : undefined;
  return (
    <AppShell navItems={NAV_ITEMS} currentPath={pathname || undefined} linkAs={NextAnchor} {...(navMenu ? { navMenu } : {})}>
      {children}
    </AppShell>
  );
}
