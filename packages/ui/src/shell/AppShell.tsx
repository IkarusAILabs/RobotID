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
  /** Account actions (e.g. Sign in), shown after the destinations as a separate group. */
  actionItems?: readonly NavItem[];
  /** Further destinations, in the footer above the trust links. */
  moreItems?: readonly NavItem[];
  /** Lines at the foot of every page, in place of the two about robot profiles. */
  notes?: readonly string[];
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
  /** A Search button in the header. The panel under the header is rendered only while it is open. */
  search?: { open: boolean; onToggle: () => void; panel: ReactNode };
}

function matches(href: string, currentPath: string | undefined): boolean {
  if (!currentPath) return false;
  if (href === "/") return currentPath === "/";
  return currentPath === href || currentPath.startsWith(`${href}/`);
}

/** Of the items that match the path, only the most specific one is the current page. */
function currentHref(items: readonly NavItem[], currentPath: string | undefined): string | null {
  let best: string | null = null;
  for (const item of items) {
    if (matches(item.href, currentPath) && (best === null || item.href.length > best.length)) best = item.href;
  }
  return best;
}

/**
 * App shell (design_system.md §5.1; screen_map.md §2): skip link → header (wordmark,
 * primary nav) → main → footer (trust links, non-affiliation line, schedule line,
 * endorsement lock-up). Landmarks: header, nav "Primary", main, nav "Trust and policies", footer.
 */
export function AppShell({
  children,
  navItems = [],
  actionItems = [],
  moreItems = [],
  notes = [
    `${brand.productName} is not affiliated with or endorsed by the manufacturers profiled.`,
    "Every claim dated and re-verified on a published schedule.",
  ],
  currentPath,
  linkAs,
  mainId = "main-content",
  navMenu,
  search,
}: AppShellProps) {
  const Link = linkAs ?? Anchor;
  const current = currentHref([...navItems, ...actionItems, ...moreItems], currentPath);
  const isCurrent = (href: string) => href === current;
  const currentTrust = currentHref(trustLinks, currentPath);
  return (
    <div className="ds-shell">
      <SkipLink targetId={mainId} />
      <header className="ds-header">
        <div className="ds-header__inner">
          <Wordmark linkAs={Link} />
          {search ? (
            <button
              type="button"
              id="site-search-toggle"
              className="ds-search-toggle"
              aria-expanded={search.open}
              aria-controls="site-search"
              onClick={search.onToggle}
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="8.5" cy="8.5" r="5.5" />
                <path d="m13 13 4.5 4.5" />
              </svg>
              Search
            </button>
          ) : null}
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
                      aria-current={isCurrent(item.href) ? "page" : undefined}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
                {actionItems.length > 0 ? <li aria-hidden="true" className="ds-nav__sep" /> : null}
                {actionItems.map((item) => (
                  <li key={item.href}>
                    <Link
                      className="ds-nav__link ds-nav__link--action"
                      href={item.href}
                      aria-current={isCurrent(item.href) ? "page" : undefined}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
        {search ? (
          <div id="site-search" className="ds-search-panel" hidden={!search.open}>
            {search.open ? search.panel : null}
          </div>
        ) : null}
      </header>
      <main id={mainId} className="ds-shell__main" tabIndex={-1}>
        {children}
      </main>
      <footer className="ds-footer">
        <div className="ds-footer__inner">
          {moreItems.length > 0 ? (
            <nav aria-label="More on this site">
              <ul className="ds-footer__list">
                {moreItems.map((item) => (
                  <li key={item.href}>
                    <Link className="ds-footer__link" href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          <nav aria-label="Trust and policies">
            <ul className="ds-footer__list">
              {trustLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    className="ds-footer__link"
                    href={item.href}
                    aria-current={item.href === currentTrust ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {notes.map((line) => (
            <p key={line} className="ds-footer__line">
              {line}
            </p>
          ))}
          <EndorsementLockup />
        </div>
      </footer>
    </div>
  );
}
