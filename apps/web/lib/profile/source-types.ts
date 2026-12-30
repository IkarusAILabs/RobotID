import { z } from "zod";

/** What kind of source stands behind a claim (EVD-08), from public.profile_source_types. */
export const SOURCE_TYPES = [
  { code: "T1", name: "Official body or peer-reviewed research", about: "Regulators, governments, certifiers, standards bodies and peer-reviewed papers." },
  { code: "T2", name: "Maker’s technical document", about: "Datasheets, specification pages and manuals from the company that makes the robot." },
  { code: "T3", name: "Company announcement or preprint", about: "Press releases, company blogs and earnings calls from a maker or customer, and papers not yet peer reviewed." },
  { code: "T4", name: "Trade or general press", about: "Reporting by established news and trade publications." },
  { code: "T5", name: "Aggregator, reseller, wiki or forum", about: "Pages that repeat or collect what others said." },
] as const;

/** One definition for every country; the Studio form and the methods page both use it. */
export const STATE_LINKED_ABOUT =
  "News media whose editorial line a government controls. Public funding alone does not count, and the same test applies to every country.";

export interface SourceType {
  code: (typeof SOURCE_TYPES)[number]["code"];
  name: string;
  stateLinked: boolean;
}

const rowSchema = z.object({
  url: z.string(),
  tier: z.enum(["T1", "T2", "T3", "T4", "T5"]),
  state_linked: z.boolean(),
});

/** Source types by address; empty when they cannot be read, so the claims still render. */
export function parseSourceTypes(raw: unknown): Map<string, SourceType> {
  const parsed = z.array(rowSchema).safeParse(raw);
  return new Map(
    (parsed.success ? parsed.data : []).map((r) => [
      r.url,
      { code: r.tier, name: SOURCE_TYPES.find((t) => t.code === r.tier)?.name ?? "", stateLinked: r.state_linked },
    ]),
  );
}

/** The label that opens a claim's sources: "Source: Trade or general press", "Sources (2), …". */
export function sourcesSummary(
  references: readonly { url: string | null }[],
  types: ReadonlyMap<string, SourceType>,
): string {
  const found = references.map((r) => (r.url ? types.get(r.url) : undefined));
  const stateLinked = found.some((t) => t?.stateLinked);
  if (references.length === 1) {
    const only = found[0];
    return only ? `Source: ${only.name}${stateLinked ? ", state-linked media" : ""}` : "Source";
  }
  return `Sources (${references.length})${stateLinked ? ", including state-linked media" : ""}`;
}
