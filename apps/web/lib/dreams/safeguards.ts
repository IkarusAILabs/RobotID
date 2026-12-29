import { conceptPath, type PublishedConcept } from "./concepts";
import type { IndexedSafeguard } from "./safeguard-filter";

/** The safeguards of every published concept, for one index (DNM-08). */
export const SAFEGUARDS_PATH = "/dreams-nightmares/safeguards";

/**
 * One entry for each different safeguard, naming every concept it answers. Those that exist today
 * come first. The order of the concepts and of their safeguards is kept.
 */
export function indexSafeguards(concepts: readonly PublishedConcept[]): IndexedSafeguard[] {
  const entries = new Map<string, IndexedSafeguard>();
  for (const c of concepts) {
    const link = { name: c.code_name, href: `${conceptPath(c.slug)}#safeguards` };
    for (const { id, ...s } of c.safeguards) {
      const same = JSON.stringify([s.type, s.response, s.actor, s.reference ?? "", s.exists_today]);
      const entry = entries.get(same);
      if (!entry) entries.set(same, { ...s, key: `${c.slug}-${id}`, concepts: [link] });
      else if (!entry.concepts.some((x) => x.href === link.href)) entry.concepts.push(link);
    }
  }
  return [...entries.values()].sort((a, b) => Number(b.exists_today) - Number(a.exists_today));
}
