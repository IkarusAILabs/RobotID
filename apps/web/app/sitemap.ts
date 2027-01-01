import type { MetadataRoute } from "next";
import { conceptPath } from "../lib/dreams/concepts";
import { loadConceptCards } from "../lib/dreams/load";
import { marketplaceOpen, openMarketplace } from "../lib/marketplace/open";
import { industriesWithListings, marketplacePages } from "../lib/marketplace/seo";
import { loadPublishedProfiles } from "../lib/published-profiles";
import { READINESS_CASES } from "../lib/readiness/cases";
import { WORK_PATH } from "../lib/readiness/work-path";
import { PUBLIC_ROUTES, siteUrl } from "../lib/seo/site";

/** Regenerated hourly; lists the public pages, the published concepts and every published evidence profile. */
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages: MetadataRoute.Sitemap = PUBLIC_ROUTES.map((r) => ({
    url: new URL(r.path, base).toString(),
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
  for (const c of READINESS_CASES) {
    pages.push({ url: new URL(`/ready/cases/${c.slug}`, base).toString(), changeFrequency: "monthly", priority: 0.7 });
  }
  for (const lesson of WORK_PATH) {
    pages.push({ url: new URL(`/ready/work/path/${lesson.slug}`, base).toString(), changeFrequency: "monthly", priority: 0.7 });
  }
  for (const c of await loadConceptCards()) {
    pages.push({ url: new URL(conceptPath(c.slug), base).toString(), changeFrequency: "monthly", priority: 0.6 });
  }
  if (await marketplaceOpen()) {
    const { found, listings } = await openMarketplace();
    pages.push(...marketplacePages(base, listings, industriesWithListings(found?.choices ?? [])));
  }
  const loaded = await loadPublishedProfiles();
  if (loaded.kind !== "ok") return pages;
  const profiles: MetadataRoute.Sitemap = loaded.profiles.map((p) => ({
    url: new URL(`/universe/${encodeURIComponent(p.slug)}`, base).toString(),
    ...(p.lastVerified ? { lastModified: p.lastVerified } : {}),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));
  return [...pages, ...profiles];
}
