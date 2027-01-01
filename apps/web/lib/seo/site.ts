import { HOME_SAFETY_PATH } from "../readiness/home-question";
import { CATEGORY_CODES } from "../universe/categories";

/**
 * The public origin used for canonical URLs, the sitemap and social cards. Set
 * NEXT_PUBLIC_SITE_URL in each environment; the live address is the fallback.
 */
const FALLBACK = "https://robotid.ikaruslabs.net";

export function siteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      const url = new URL(raw);
      if (url.protocol === "https:" || url.protocol === "http:") return new URL(url.origin);
    } catch {
      // fall through to the default
    }
  }
  return new URL(FALLBACK);
}

/** Public pages listed in the sitemap, with how often they change. */
export const PUBLIC_ROUTES: readonly { path: string; changeFrequency: "daily" | "weekly" | "monthly"; priority: number }[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/ready", changeFrequency: "weekly", priority: 0.9 },
  { path: HOME_SAFETY_PATH, changeFrequency: "monthly", priority: 0.9 },
  { path: "/academy", changeFrequency: "monthly", priority: 0.7 },
  { path: "/ready/work", changeFrequency: "weekly", priority: 0.9 },
  { path: "/ready/work/path", changeFrequency: "monthly", priority: 0.8 },
  { path: "/ready/cases", changeFrequency: "monthly", priority: 0.8 },
  { path: "/ready/demo-or-deployment", changeFrequency: "weekly", priority: 0.8 },
  { path: "/ready/checks", changeFrequency: "weekly", priority: 0.7 },
  { path: "/case-studies", changeFrequency: "weekly", priority: 0.7 },
  { path: "/universe", changeFrequency: "daily", priority: 0.9 },
  { path: "/universe/compare", changeFrequency: "weekly", priority: 0.5 },
  { path: "/observatory", changeFrequency: "daily", priority: 0.6 },
  ...CATEGORY_CODES.map((code) => ({ path: `/universe/category/${code}`, changeFrequency: "daily" as const, priority: 0.7 })),
  { path: "/explore", changeFrequency: "monthly", priority: 0.8 },
  { path: "/dreams-nightmares", changeFrequency: "weekly", priority: 0.7 },
  { path: "/dreams-nightmares/safeguards", changeFrequency: "weekly", priority: 0.5 },
  { path: "/dreams-nightmares/foundations", changeFrequency: "weekly", priority: 0.5 },
  { path: "/journey", changeFrequency: "monthly", priority: 0.6 },
  { path: "/methods", changeFrequency: "monthly", priority: 0.5 },
  { path: "/about", changeFrequency: "monthly", priority: 0.5 },
  { path: "/content-policy", changeFrequency: "monthly", priority: 0.3 },
  { path: "/corrections", changeFrequency: "weekly", priority: 0.3 },
  { path: "/accessibility", changeFrequency: "monthly", priority: 0.3 },
  { path: "/licences", changeFrequency: "monthly", priority: 0.2 },
  { path: "/licences/open-source", changeFrequency: "monthly", priority: 0.1 },
  { path: "/privacy", changeFrequency: "monthly", priority: 0.2 },
  { path: "/cookies", changeFrequency: "monthly", priority: 0.2 },
  { path: "/terms", changeFrequency: "monthly", priority: 0.2 },
  { path: "/acceptable-use", changeFrequency: "monthly", priority: 0.2 },
];

/**
 * Areas search engines must not index: accounts, sign-in, the company workspace and the staff Studio.
 * Listings (/solutions) and the page about their labels (/trust) are taken off it while the marketplace is open to everyone
 * (disallowed() in lib/marketplace/seo.ts, ADR-029).
 */
export const PRIVATE_PREFIXES = ["/studio", "/auth", "/profile", "/workspace", "/solutions", "/trust", "/ready/members"] as const;

/**
 * Metadata for an indexable page: its canonical address and a complete Open Graph block
 * (a page's openGraph replaces the layout's rather than merging with it).
 */
export function pageMetadata({
  title,
  description,
  path,
  siteName,
  type = "website",
  image,
}: {
  title: string;
  description: string;
  path: string;
  siteName: string;
  type?: "website" | "article";
  /** The page's own social card; without one it uses app/opengraph-image.tsx. */
  image?: { url: string; alt: string; width: number; height: number };
}) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type, siteName, locale: "en_GB", title, description, url: path, ...(image ? { images: [image] } : {}) },
    twitter: { card: "summary_large_image" as const, title, description, ...(image ? { images: [image] } : {}) },
  };
}
