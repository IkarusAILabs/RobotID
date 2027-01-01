import type { MetadataRoute } from "next";
import { marketplaceOpen } from "../lib/marketplace/open";
import { disallowed } from "../lib/marketplace/seo";
import { PRIVATE_PREFIXES, siteUrl } from "../lib/seo/site";

export const revalidate = 300;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = siteUrl();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: disallowed(PRIVATE_PREFIXES, await marketplaceOpen()) }],
    sitemap: new URL("/sitemap.xml", base).toString(),
    host: base.origin,
  };
}
