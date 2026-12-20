import { z } from "zod";
import { PROPERTY_PATTERN } from "../profile/properties";
import { isWorkTaskGroup } from "../readiness/work";
import { BODY_FORM_CODES } from "../universe/body-forms";
import { CATEGORY_CODES } from "../universe/categories";
import { SLUG_PATTERN } from "./parse";
import { missingQuotes } from "./page-text";
import { CONFIDENCE_OPTIONS, DEPLOYMENT_STATUSES } from "./vocab";

/*
 * Prepared profile files for the Studio import (format "profile-draft-v1"). A file holds a
 * draft profile, its sources and its claims with quotes. It may leave out the source text:
 * the editor pastes that from the live page at import time, so every quote is checked against
 * what the editor actually read. The database applies every Studio rule again
 * (public.studio_import_entity_draft); this module turns a file and the editor's input into
 * the document it takes, and explains problems in sentences.
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[a-z0-9][a-z0-9-]{0,39}$/;

const quoteSchema = z.object({
  source: z.string().regex(KEY),
  quote: z.string().trim().min(1).max(2000),
  locator: z.string().trim().max(200).optional(),
});

const claimSchema = z.object({
  property: z.string().regex(PROPERTY_PATTERN),
  value: z.string().trim().min(1).max(500),
  unit: z.string().trim().max(20).optional(),
  evidence_class: z.enum(["IV", "MD", "RD", "PR", "UC"]),
  confidence: z.enum(["high", "medium", "low"]),
  capability_status: z.enum(["demonstrated", "claimed", "target"]).optional(),
  /** Capability class for Connections (a slug from Studio → Capability classes). */
  capability_class: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .max(60)
    .optional(),
  task_group: z.string().optional(),
  quotes: z.array(quoteSchema).min(1).max(5),
});

const sourceSchema = z.object({
  key: z.string().regex(KEY),
  url: z.string().regex(/^https:\/\/\S+$/),
  publisher: z.string().trim().min(1).max(200),
  /** Optional: the editor gives the title in their browser tab when the file has none. */
  title: z.string().trim().min(1).max(300).optional(),
  tier: z.enum(["T1", "T2", "T3", "T4", "T5"]),
  published_at: z.string().regex(DAY).optional(),
  fetch_mode: z.enum(["full", "snippet_only"]),
  archived_url: z
    .string()
    .regex(/^https:\/\/\S+$/)
    .optional(),
  /** What to copy from the page, for the editor. */
  what_to_copy: z.string().trim().max(500).optional(),
  /** Optional in a file: normally pasted by the editor at import time. */
  text: z.string().optional(),
});

const STATUS_CODES = DEPLOYMENT_STATUSES.map((s) => s.code) as [string, ...string[]];

export const profileFileSchema = z.object({
  format: z.literal("profile-draft-v1"),
  prepared_on: z.string().regex(DAY).optional(),
  notes: z.array(z.string().trim().min(1).max(500)).max(10).optional(),
  entity: z.object({
    canonical_name: z.string().trim().min(1).max(200),
    slug: z.string().regex(SLUG_PATTERN).max(100),
    model: z.string().trim().max(100).optional(),
    variant: z.string().trim().max(100).optional(),
    deployment_status_code: z.enum(STATUS_CODES),
    summary: z.string().trim().min(1).max(1000),
    non_affiliation_name: z.string().trim().min(1).max(200),
    /** Robotics Universe categories (lib/universe/categories.ts), reviewed with the profile. */
    categories: z.array(z.enum(CATEGORY_CODES)).max(CATEGORY_CODES.length).optional(),
    /** Body plan (lib/universe/body-forms.ts); picks the illustrative 3D model. */
    body_form: z.enum(BODY_FORM_CODES).optional(),
  }),
  sources: z.array(sourceSchema).min(1).max(10),
  claims: z.array(claimSchema).min(1).max(60),
});

export type ProfileFile = z.infer<typeof profileFileSchema>;

/** Problems a file has beyond its shape: duplicate keys, unknown sources, missing statuses. */
function crossCheck(file: ProfileFile): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  for (const s of file.sources) {
    if (keys.has(s.key)) problems.push(`Two sources use the key "${s.key}".`);
    keys.add(s.key);
  }
  file.claims.forEach((c, i) => {
    const at = `Claim ${i + 1} (${c.property})`;
    if (c.property === "capability" && !c.capability_status)
      problems.push(`${at} needs a capability status.`);
    if (c.capability_class && c.property !== "capability")
      problems.push(`${at} has a capability class but is not a capability.`);
    if (c.task_group && !isWorkTaskGroup(c.task_group))
      problems.push(`${at} names an unknown kind of work.`);
    c.quotes.forEach((q, j) => {
      if (!keys.has(q.source))
        problems.push(
          `${at}, quote ${j + 1}, names the source "${q.source}", which the file does not have.`,
        );
    });
  });
  return problems;
}

/** Parses a file (object or JSON text). Problems are sentences an editor can act on. */
export function parseProfileFile(
  raw: unknown,
): { ok: true; file: ProfileFile } | { ok: false; problems: string[] } {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return {
        ok: false,
        problems: [
          "The file is not valid JSON. Copy the whole file, from the first { to the last }.",
        ],
      };
    }
  }
  const parsed = profileFileSchema.safeParse(value);
  if (!parsed.success) {
    return {
      ok: false,
      problems: parsed.error.issues
        .slice(0, 8)
        .map((i) => `${i.path.join(".") || "file"}: ${i.message}`),
    };
  }
  const problems = crossCheck(parsed.data);
  return problems.length > 0 ? { ok: false, problems } : { ok: true, file: parsed.data };
}

/** How a source's text reached the import: copied by the server, or pasted by the editor. */
export type Capture = "server_copy" | "editor_paste";

export interface CapturedSource {
  text: string;
  capture: Capture;
  /** Title from the copied page or typed by the editor; the file's title is used if empty. */
  title?: string;
}

export interface ImportInput {
  /** The text for each source, by source key. */
  sources: Record<string, CapturedSource>;
  /** The editor confirmed opening each source and checking its quotes. */
  confirmed: boolean;
  /** The day the editor checked the sources (deployment status evidenced on). */
  checkedOn: string;
  today: string;
}

/** Field ids for the import form. */
export const sourceTextField = (key: string) => `import-source-${key}`;
export const sourceTitleField = (key: string) => `import-title-${key}`;
export const CHECKED_ON_FIELD = "import-checked-on";
export const CONFIRM_FIELD = "import-confirm-read";
export const FILE_FIELD = "import-file";

/** The quotes the file takes from one source. */
export function quotesFrom(file: ProfileFile, key: string): string[] {
  return file.claims.flatMap((c) => c.quotes.filter((q) => q.source === key).map((q) => q.quote));
}

const list = (quotes: string[]) => quotes.map((q) => `“${q}”`).join("; ");

/** The document for public.studio_import_entity_draft, or field errors keyed by form field. */
export function buildImportDoc(
  file: ProfileFile,
  input: ImportInput,
): { ok: true; doc: Record<string, unknown> } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!input.confirmed) {
    errors[CONFIRM_FIELD] =
      "Confirm that you opened each page and found every quote in the table on it.";
  }
  if (!DAY.test(input.checkedOn))
    errors[CHECKED_ON_FIELD] = "Give the date you checked the sources, as year-month-day.";
  else if (input.checkedOn > input.today)
    errors[CHECKED_ON_FIELD] = "The date you checked cannot be in the future.";

  const sources = file.sources.map((s) => {
    const got = input.sources[s.key];
    const text = (got?.text ?? "").trim();
    const field = sourceTextField(s.key);
    if (!got || text.length < 20) {
      errors[field] =
        `There is no text for ${s.url}. Paste the lines that contain these quotes: ${list(quotesFrom(file, s.key))}.`;
    } else if (text.length > 200000) {
      errors[field] =
        "Paste at most 200,000 characters: only the lines with the quotes are needed.";
    } else {
      const missing = missingQuotes(text, quotesFrom(file, s.key));
      if (missing.length > 0) {
        errors[field] =
          got.capture === "server_copy"
            ? `The copy of ${s.url} made now does not contain ${list(missing)}. The page may have changed: check it. If the text is there, paste the lines that contain it below.`
            : `What you pasted for ${s.url} does not contain ${list(missing)}, word for word. Copy the lines that contain them from the page.`;
      }
    }
    const title = (got?.title ?? "").trim() || s.title || "";
    if (!title)
      errors[sourceTitleField(s.key)] = "Give the title shown in your browser tab for this page.";
    else if (title.length > 300) errors[sourceTitleField(s.key)] = "Give at most 300 characters.";
    return {
      key: s.key,
      url: s.url,
      publisher: s.publisher,
      title,
      tier: s.tier,
      published_at: s.published_at ?? null,
      fetch_mode: got?.capture === "server_copy" ? "full" : s.fetch_mode,
      archived_url: s.archived_url ?? null,
      capture: got?.capture ?? "editor_paste",
      text,
    };
  });
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const claims = file.claims.map((c) => {
    const confidence = CONFIDENCE_OPTIONS.find((o) => o.code === c.confidence)!;
    return {
      property: c.property,
      value_raw_text: c.value,
      unit: c.unit ?? null,
      evidence_class: c.evidence_class,
      confidence: confidence.value,
      show_unverified_label: c.confidence === "low" || c.evidence_class === "UC",
      capability_status: c.property === "capability" ? (c.capability_status ?? null) : null,
      task_group: c.task_group ?? null,
      capability_node: c.property === "capability" ? (c.capability_class ?? null) : null,
      quotes: c.quotes.map((q) => ({
        source: q.source,
        quote: q.quote,
        locator: q.locator ?? null,
      })),
    };
  });

  return {
    ok: true,
    doc: {
      editor_confirmed_read: true,
      entity: {
        ...file.entity,
        model: file.entity.model ?? null,
        variant: file.entity.variant ?? null,
        categories: file.entity.categories ?? [],
        body_form: file.entity.body_form ?? null,
        deployment_status_evidenced_on: input.checkedOn,
      },
      sources,
      claims,
    },
  };
}

/** "import_failed: claim 3 (payload_kg) quote 1 — quote_not_found: …" → the item and the cause. */
export function splitImportError(message: string): { item: string | null; cause: string } {
  const m = /^import_failed:\s*(.+?)\s+—\s+([\s\S]*)$/.exec(message);
  return m ? { item: m[1]!, cause: m[2]! } : { item: null, cause: message };
}
