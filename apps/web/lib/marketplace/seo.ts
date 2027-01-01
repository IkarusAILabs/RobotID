/**
 * What search engines and shared links get once the marketplace is open (ADR-029). Nothing here says
 * more than the page does: no price, rating or review, because those would read as an offer or as our opinion.
 */
import type { MetadataRoute } from "next";
import type { PublishedListing } from "./listings";
import type { Choice } from "./search";

type Page = MetadataRoute.Sitemap[number];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** One paragraph, cut at a word. */
export function short(text: string, max = 155): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, "")}…`;
}

/** Industries that at least one published listing names, in the order of the database. */
export const industriesWithListings = (choices: readonly Choice[]): Choice[] => choices.filter((c) => c.kind === "industry" && c.listings > 0);

/** The addresses for the sitemap, from the payload of marketplace_listings(). */
export function marketplacePages(base: URL, listings: unknown, industries: readonly Choice[]): MetadataRoute.Sitemap {
  const page = (path: string, changeFrequency: Page["changeFrequency"], priority: number): Page => ({ url: new URL(path, base).toString(), changeFrequency, priority });
  const rows = Array.isArray(listings) ? listings.filter(isRecord) : [];
  return [
    page("/solutions", "daily", 0.9),
    page("/solutions/industries", "weekly", 0.7),
    page("/solutions/for-developers", "monthly", 0.6),
    page("/trust", "monthly", 0.6),
    ...industries.map((c) => page(`/solutions/industries/${c.code}`, "weekly", 0.7)),
    ...rows
      .filter((l) => typeof l.slug === "string")
      .map((l) => {
        const at = typeof l.published_at === "string" ? new Date(l.published_at) : null;
        return { ...page(`/solutions/${encodeURIComponent(String(l.slug))}`, "weekly", 0.8), ...(at && !Number.isNaN(at.getTime()) ? { lastModified: at } : {}) };
      }),
  ];
}

/**
 * robots.txt: listings stay out until the marketplace is open. Forms always do. Searches and comparisons say
 * "noindex" themselves, and a search engine has to read the page to see that, so they are not named here.
 */
export function disallowed(prefixes: readonly string[], open: boolean): string[] {
  const kept = open ? prefixes.filter((p) => p !== "/solutions" && p !== "/trust") : [...prefixes];
  return [
    ...kept.map((p) => `${p}/`),
    ...kept,
    ...(open ? ["/solutions/*/enquire", "/solutions/*/report"] : []),
  ];
}

/** schema.org description of a listing. The company is named as the author of the text, which is what we know. */
export function listingData(base: URL, slug: string, { solution, company, publishedAt }: PublishedListing): object {
  const url = new URL(`/solutions/${encodeURIComponent(slug)}`, base).toString();
  const author = { "@type": "Organization", name: company.name };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ItemPage",
        "@id": url,
        url,
        name: solution.texts.name,
        description: short(solution.texts.summary, 300),
        ...(publishedAt ? { datePublished: publishedAt } : {}),
        inLanguage: "en-GB",
        author,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Solutions", item: new URL("/solutions", base).toString() },
          { "@type": "ListItem", position: 2, name: solution.texts.name, item: url },
        ],
      },
    ],
  };
}

/** JSON for a script element. "<" is escaped, so that no text can close the element. */
export const scriptJson = (data: object): string => JSON.stringify(data).replace(/</g, "\\u003c");
