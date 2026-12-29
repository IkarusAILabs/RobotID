import { z } from "zod";
import { checkElement, type ElementErrors } from "./concept-elements";
import { checkPanel } from "./concept-panels";
import { checkSafeguard, PERSPECTIVES, readPerspective } from "./concept-perspectives";

/*
 * Prepared concept drafts for the Studio import (DNX-01, format "concept-draft-v1"). A file holds
 * the sources, elements, texts, safeguards and panels of one concept. The page reads it in the
 * browser to show each source with its quotes, and the server reads it again. The rules are those
 * of the Studio's forms, and the database applies them once more (studio_import_concept_draft).
 */

export const MAX_IMPORT_BYTES = 300_000;

const KEY = /^[a-z0-9][a-z0-9-]{0,39}$/;
const key = z.string().regex(KEY, "use small letters, digits and hyphens");
const text = z.string().trim();

const fileSchema = z.strictObject({
  format: z.literal("concept-draft-v1"),
  code_name: text.min(3).max(60),
  sources: z
    .array(
      z.strictObject({
        key,
        url: text.regex(/^https?:\/\/\S+$/, "give the full web address"),
        title: text.min(1).max(300),
        publisher: text.min(1).max(200),
        tier: z.enum(["T1", "T2", "T3", "T4", "T5"]),
      }),
    )
    .max(40),
  elements: z
    .array(
      z.strictObject({
        key,
        type: text,
        /** A value of TIER_OPTIONS, such as "research_demonstrated:trl_3_4". */
        tier: text,
        body: text,
        perspective: text.optional(),
        target: z.boolean().optional(),
        source: key.optional(),
        quote: text.optional(),
        basis: z.array(key).optional(),
      }),
    )
    .min(1)
    .max(60),
  perspectives: z.partialRecord(z.enum(["dream", "nightmare", "dual_use"]), z.record(z.string(), text)),
  safeguards: z
    .array(
      z.strictObject({ type: text, response: text, actor: text, exists_today: z.boolean(), reference: text.optional() }),
    )
    .max(40),
  panels: z.array(z.strictObject({ topic: text, body: text, would_need: text, elements: z.array(key) })).max(20),
});
export type ConceptFile = z.infer<typeof fileSchema>;

export type ParsedConceptFile = { ok: true; file: ConceptFile } | { ok: false; problems: string[] };

export function parseConceptFile(raw: string): ParsedConceptFile {
  if (raw.length > MAX_IMPORT_BYTES) return { ok: false, problems: ["The file is too large for one concept."] };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, problems: ["That is not a valid JSON file. Choose the concept’s .json file."] };
  }
  const p = fileSchema.safeParse(json);
  if (!p.success) {
    return {
      ok: false,
      problems: p.error.issues.slice(0, 10).map((i) => `${i.path.length > 0 ? i.path.join(" → ") : "The file"}: ${i.message}.`),
    };
  }
  const problems = checkFile(p.data);
  return problems.length > 0 ? { ok: false, problems } : { ok: true, file: p.data };
}

const elementInput = (e: ConceptFile["elements"][number]) =>
  checkElement({
    type: e.type,
    body: e.body,
    tier: e.tier,
    perspective: e.perspective ?? "",
    target: e.target ?? false,
    snapshotId: e.source ?? "",
    quote: e.quote ?? "",
    basis: e.basis ?? [],
  });

const safeguardInput = (s: ConceptFile["safeguards"][number]) =>
  checkSafeguard({
    type: s.type,
    response: s.response,
    actor: s.actor,
    state: s.exists_today ? "today" : "proposal",
    reference: s.reference ?? "",
  });

const list = (errors: Partial<Record<string, string>> | ElementErrors): string =>
  Object.values(errors)
    .filter((m): m is string => Boolean(m))
    .join(" ");

/** The Studio's own form rules, and whether the parts of the file fit together. */
function checkFile(file: ConceptFile): string[] {
  const problems: string[] = [];
  const say = (where: string, message: string) => {
    if (message) problems.push(`${where}: ${message}`);
  };
  const sources = new Set(file.sources.map((s) => s.key));
  const elements = new Map(file.elements.map((e) => [e.key, e]));
  if (sources.size < file.sources.length) say("Sources", "Every source needs its own key.");
  if (elements.size < file.elements.length) say("Elements", "Every element needs its own key.");
  for (const s of file.sources) {
    if (!file.elements.some((e) => e.source === s.key)) say(`Source “${s.key}”`, "No element quotes it.");
  }
  for (const e of file.elements) {
    const where = `Element “${e.key}”`;
    say(where, list(elementInput(e).errors));
    if (e.source && !sources.has(e.source)) say(where, `The file has no source “${e.source}”.`);
    for (const b of e.basis ?? []) {
      const tier = elements.get(b)?.tier.split(":")[0];
      if (!tier) say(where, `The file has no element “${b}”.`);
      else if (tier !== "research_demonstrated" && tier !== "emerging_development") {
        say(where, `It is projected from “${b}”, which is not a research or emerging element.`);
      }
    }
  }
  for (const p of PERSPECTIVES) {
    const given = file.perspectives[p.value];
    if (!given) continue;
    const known = [...p.sections, ...p.extras].map((s) => s.key);
    const unknown = Object.keys(given).filter((k) => !known.includes(k));
    if (unknown.length > 0) say(p.label, `It has no part called ${unknown.map((k) => `“${k}”`).join(", ")}.`);
    say(p.label, list(readPerspective(p, (name) => given[name] ?? "").errors));
  }
  file.safeguards.forEach((s, i) => say(`Safeguard ${i + 1}`, list(safeguardInput(s).errors)));
  file.panels.forEach((n, i) => {
    say(`Science panel ${i + 1}`, list(checkPanel(n)));
    const gone = n.elements.filter((k) => !elements.has(k));
    if (gone.length > 0) say(`Science panel ${i + 1}`, `The file has no element ${gone.map((k) => `“${k}”`).join(", ")}.`);
  });
  return problems;
}

/** The quotes an editor must find on a source's page. */
export function quotesOf(file: ConceptFile, source: string): string[] {
  return [...new Set(file.elements.flatMap((e) => (e.source === source && e.quote ? [e.quote] : [])))];
}

/** What `studio_import_concept_draft` takes. `texts` holds the page text of each source. */
export function buildConceptImport(file: ConceptFile, texts: Readonly<Record<string, string>>) {
  return {
    code_name: file.code_name,
    sources: file.sources.map((s) => ({ ...s, text: texts[s.key] ?? "" })),
    // The database puts the stored copy of the source in place of its key.
    elements: file.elements.map((e) => ({ ...elementInput(e).fields, snapshot_id: null, key: e.key, source: e.source ?? null })),
    perspectives: Object.fromEntries(
      PERSPECTIVES.flatMap((p) => {
        const given = file.perspectives[p.value];
        return given ? [[p.value, readPerspective(p, (name) => given[name] ?? "").fields] as const] : [];
      }),
    ),
    safeguards: file.safeguards.map((s) => safeguardInput(s).fields),
    panels: file.panels,
  };
}

/** The names of the page's fields for one source. */
export const readField = (key: string): string => `read-${key}`;
export const pasteField = (key: string): string => `paste-${key}`;

/**
 * The address comes from a file, so the server copies pages only from these publishers. For any
 * other address the editor pastes the text. Add a publisher here only if it is a public site.
 */
const COPY_HOSTS = [
  "arxiv.org",
  "bostondynamics.com",
  "caltech.edu",
  "harvard.edu",
  "mdpi.com",
  "mit.edu",
  "nasa.gov",
  "spectrum.ieee.org",
  "stanford.edu",
  "upenn.edu",
] as const;

export function mayCopy(address: string | URL): boolean {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "" || url.username !== "" || url.password !== "") return false;
  return COPY_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));
}
