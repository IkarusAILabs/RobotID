import "server-only";
import { brand, type NavItem } from "@platform/ui";

/*
 * The menus. Kept on the server and given to the page frame, so that the one for an open marketplace is not in
 * the JavaScript of every page before there is such a marketplace.
 */
export interface SiteMenu {
  items: readonly NavItem[];
  /** Further destinations, in the footer. */
  more?: readonly NavItem[];
  /** Lines at the foot of every page, when the usual ones do not fit. */
  notes?: readonly string[];
  /** The search in the header. It finds robot profiles, not solutions, so beside a marketplace it would mislead. */
  robotSearch: boolean;
}

/**
 * Primary destinations (immersive_redesign.md §3). Only places that exist; account actions are
 * a separate group so the destinations read as places. Methods stays in the footer trust links.
 */
const ITEMS: readonly NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/universe", label: "Robotics Universe" },
  { href: "/explore", label: "Explore" },
  { href: "/ready", label: "Readiness Academy" },
  { href: "/dreams-nightmares", label: brand.dnModuleName },
  { href: "/ready/cases", label: "Case Studies" },
  { href: "/journey", label: "My Journey" },
];

/** Once the marketplace is open to everyone (ADR-029), what we wrote before moves to the footer, at the same addresses. */
export function siteMenu(marketplaceOpen: boolean): SiteMenu {
  if (!marketplaceOpen) return { items: ITEMS, robotSearch: true };
  return {
    items: [
      { href: "/", label: "Home" },
      { href: "/solutions", label: "Solutions" },
      { href: "/solutions/industries", label: "Industries" },
      { href: "/trust", label: "Trust and assurance" },
      { href: "/observatory", label: "Market intelligence" },
      { href: "/solutions/for-developers", label: "For developers" },
    ],
    more: ITEMS.filter((i) => i.href !== "/"),
    notes: [
      "Companies write their own listings. We do not test, certify or approve products.",
      `${brand.productName} is not affiliated with or endorsed by the companies listed or the manufacturers profiled.`,
      "Every claim in our own robot profiles is dated, and re-verified on a published schedule.",
    ],
    robotSearch: false,
  };
}
