import type { NavItem } from "./types";

/** Footer trust links (screen_map.md §2.3), in the documented order. */
export const trustLinks: readonly NavItem[] = [
  { href: "/about", label: "About" },
  { href: "/methods", label: "Methods and evidence standards" },
  { href: "/content-policy", label: "Content and information-hazard policy" },
  { href: "/corrections", label: "Corrections log and report an error" },
  { href: "/accessibility", label: "Accessibility statement" },
  { href: "/licences", label: "Licences and attributions" },
  { href: "/privacy", label: "Privacy notice" },
  { href: "/cookies", label: "Cookies and browser storage" },
  { href: "/terms", label: "Terms (adults only, 18+)" },
  { href: "/acceptable-use", label: "Acceptable use" },
];
