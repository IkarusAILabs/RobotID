import type { ProfileSnapshot } from "../profile/snapshot";
import { conceptPath, sourceUnderReview, webUrl, type PublishedConcept, type PublishedElement } from "./concepts";

/** The real research and robots each published concept starts from (DNM-07). */
export const FOUNDATIONS_PATH = "/dreams-nightmares/foundations";

/** What a reader needs of a robot in the Universe. */
export type RobotLink = Pick<ProfileSnapshot, "slug" | "name" | "maturity" | "deploymentStatusDiscontinued">;

export interface Foundation {
  id: string;
  body: string;
  tier: "RTF" | "RDC" | "ED";
  target: boolean;
  source: { title: string; publisher: string | null; url: string | null } | null;
  /** Its source changed, and an editor is checking it (DNM-13). */
  underReview: boolean;
  /** Published robots with a claim that cites the same page. */
  robots: RobotLink[];
  /** The concept's own hypothetical elements that are projected from this one. */
  projections: string[];
}

export interface ConceptFoundations {
  slug: string;
  name: string;
  href: string;
  foundations: Foundation[];
}

const REAL = ["RTF", "RDC", "ED"] as const;
const isReal = (e: PublishedElement): e is PublishedElement & { tier: Foundation["tier"] } =>
  (REAL as readonly string[]).includes(e.tier);

/** The same page, written slightly differently. The query stays: it can choose the page. */
export function pageKey(address: string | null | undefined): string | null {
  const url = webUrl(address);
  if (!url) return null;
  try {
    const u = new URL(url);
    return `${u.host.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}${u.search}`;
  } catch {
    return null;
  }
}

function robotsByPage(profiles: readonly ProfileSnapshot[]): Map<string, RobotLink[]> {
  const pages = new Map<string, RobotLink[]>();
  for (const p of profiles) {
    const cited = new Set(p.claims.flatMap((c) => c.references.map((r) => pageKey(r.url))));
    for (const key of cited) {
      if (!key) continue;
      const { slug, name, maturity, deploymentStatusDiscontinued } = p;
      pages.set(key, [...(pages.get(key) ?? []), { slug, name, maturity, deploymentStatusDiscontinued }]);
    }
  }
  return pages;
}

/** Each concept with its real elements, from what is in use to what is still being developed. */
export function conceptFoundations(
  concepts: readonly PublishedConcept[],
  profiles: readonly ProfileSnapshot[],
): ConceptFoundations[] {
  const pages = robotsByPage(profiles);
  return concepts.map((c) => ({
    slug: c.slug,
    name: c.code_name,
    href: conceptPath(c.slug),
    foundations: c.elements
      .filter(isReal)
      .sort((a, b) => REAL.indexOf(a.tier) - REAL.indexOf(b.tier))
      .map((e) => ({
        id: e.id,
        body: e.body,
        tier: e.tier,
        target: e.target === true,
        source: e.source_title
          ? { title: e.source_title, publisher: e.publisher ?? null, url: webUrl(e.source_url) }
          : null,
        underReview: sourceUnderReview(c, e),
        robots: pages.get(pageKey(e.source_url) ?? "") ?? [],
        projections: c.elements.filter((x) => x.tier === "HE" && x.basis.includes(e.id)).map((x) => x.body),
      })),
  }));
}
