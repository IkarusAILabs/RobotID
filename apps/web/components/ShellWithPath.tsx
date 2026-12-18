"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AppShell, type NavItem, type ShellLinkProps } from "@platform/ui";

/**
 * Primary destinations (immersive_redesign.md §3). Only places that exist; account actions are
 * a separate group so the destinations read as places. Methods stays in the footer trust links.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/universe", label: "Robotics Universe" },
  { href: "/explore", label: "Explore" },
  { href: "/ready", label: "Readiness Academy" },
  { href: "/dreams-nightmares", label: "DREAMS & NIGHTMARES" },
  { href: "/ready/cases", label: "Case Studies" },
  { href: "/journey", label: "My Journey" },
];

const ACTION_ITEMS: readonly NavItem[] = [
  { href: "/auth/sign-in", label: "Sign in" },
  { href: "/auth/sign-up", label: "Create account" },
];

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
export function ShellWithPath({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  // Rendered collapsed from the server so the page does not jump when JavaScript arrives
  // (PERF-01 CLS). With JavaScript off, CSS (@media (scripting: none)) shows the full list.
  const navMenu = { open, onToggle: () => setOpenOn(open ? null : pathname) };
  return (
    <AppShell navItems={NAV_ITEMS} actionItems={ACTION_ITEMS} currentPath={pathname || undefined} linkAs={NextAnchor} navMenu={navMenu}>
      {children}
    </AppShell>
  );
}
