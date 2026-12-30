import type { ProfileClaim } from "./snapshot";
import type { SourceType } from "./source-types";

export interface OriginalSource {
  url: string;
  title: string | null;
  publisher: string | null;
  /** "bostondynamics.com", so readers see where a link leads. */
  host: string;
  type: SourceType | null;
  archivedUrl: string | null;
  retrievedOn: string | null;
  /** How many quotes on the profile come from it. */
  quotes: number;
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** Every page the profile quotes, once each, the most quoted first. */
export function originalSources(claims: readonly ProfileClaim[], types: ReadonlyMap<string, SourceType>): OriginalSource[] {
  const byUrl = new Map<string, OriginalSource>();
  for (const r of claims.flatMap((c) => c.references)) {
    const host = r.url ? hostOf(r.url) : null;
    if (!r.url || !host) continue;
    const seen = byUrl.get(r.url);
    if (!seen) {
      byUrl.set(r.url, {
        url: r.url,
        title: r.title,
        publisher: r.publisher,
        host,
        type: types.get(r.url) ?? null,
        archivedUrl: r.archivedUrl,
        retrievedOn: r.retrievedOn,
        quotes: 1,
      });
      continue;
    }
    seen.quotes += 1;
    // The latest reading, with its archived copy.
    if (r.retrievedOn && (!seen.retrievedOn || r.retrievedOn > seen.retrievedOn)) {
      seen.retrievedOn = r.retrievedOn;
      seen.archivedUrl = r.archivedUrl ?? seen.archivedUrl;
    }
  }
  return [...byUrl.values()].sort((a, b) => b.quotes - a.quotes);
}

/**
 * The maker's own page about the robot: a page the maker published, its technical page before an
 * announcement. Null when the profile quotes none, so nothing else is passed off as the maker's.
 */
export function makerPage(sources: readonly OriginalSource[], maker: string | null): OriginalSource | null {
  const name = maker?.trim().toLowerCase();
  if (!name) return null;
  const own = sources.filter((s) => s.publisher?.trim().toLowerCase() === name);
  return own.find((s) => s.type?.code === "T2") ?? own[0] ?? null;
}
