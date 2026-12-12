import type { ReactNode } from "react";
import { brand } from "../tokens/brand";
import { Anchor } from "./Anchor";
import { EndorsementLockup } from "./EndorsementLockup";
import { SkipLink } from "./SkipLink";
import { trustLinks } from "./trustLinks";
import type { LinkComponent, NavItem } from "./types";
import { Wordmark } from "./Wordmark";

export interface AppShellProps {
  children: ReactNode;
  /** Primary navigation items. Only list destinations that exist. */
  navItems?: readonly NavItem[];
  /** Current pathname, used to set aria-current="page". */
  currentPath?: string;
  /** Link component (e.g. a next/link adapter). Defaults to a plain anchor. */
  linkAs?: LinkComponent;
  /** id of <main>; the skip link targets it. */
  mainId?: string;
  /**
   * Collapsible primary navigation on narrow screens. Pass it only once scripts run, so the
   * menu is always reachable without JavaScript.
   */
  navMenu?: { open: boolean; onToggle: () => void };
}

function isCurrent(href: string, currentPath: string | undefined): boolean {
  if (!currentPath) return false;
  if (href === "/") return currentPath === "/";
  return currentPath === href || currentPath.startsWith(`${href}/`);
}

/**
 * App shell (design_system.md §5.1; screen_map.md §2): skip link → header (wordmark,
 * primary nav) → main → footer (trust links, non-affiliation line, schedule line,
 * endorsement lock-up). Landmarks: header, nav "Primary", main, nav "Trust and policies", footer.
 */
export function AppShell({
  children,
  navItems = [],
  currentPath,
  linkAs,
  mainId = "main-content",
  navMenu,
}: AppShellProps) {
  const Link = linkAs ?? Anchor;
  return (
    <div className="ds-shell">
      <SkipLink targetId={mainId} />
      <header className="ds-header">
        <div className="ds-header__inner">
          <Wordmark linkAs={Link} />
          {navItems.length > 0 && navMenu ? (
            <button
              type="button"
              className="ds-nav__toggle"
              aria-expanded={navMenu.open}
              aria-controls="primary-nav-list"
              onClick={navMenu.onToggle}
            >
              <span aria-hidden="true" className="ds-nav__toggle-icon">
                {navMenu.open ? "✕" : "☰"}
              </span>
              Menu
            </button>
          ) : null}
          {navItems.length > 0 ? (
            <nav aria-label="Primary" className="ds-nav">
              <ul
                id="primary-nav-list"
                className="ds-nav__list"
                data-collapsed={navMenu && !navMenu.open ? "true" : undefined}
              >
                {navItems.map((item) => (
                  <li key={item.href}>
                    <Link
                      className="ds-nav__link"
                      href={item.href}
                      aria-current={isCurrent(item.href, currentPath) ? "page" : undefined}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </header>
      <main id={mainId} className="ds-shell__main" tabIndex={-1}>
        {children}
      </main>
      <footer className="ds-footer">
        <div className="ds-footer__inner">
          <nav aria-label="Trust and policies">
            <ul className="ds-footer__list">
              {trustLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    className="ds-footer__link"
                    href={item.href}
                    aria-current={isCurrent(item.href, currentPath) ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="ds-footer__line">
            {brand.productName} is not affiliated with or endorsed by the manufacturers profiled.
          </p>
          <p className="ds-footer__line">Every claim dated and re-verified on a published schedule.</p>
          <EndorsementLockup />
        </div>
      </footer>
    </div>
  );
}
