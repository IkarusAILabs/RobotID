/**
 * Submitting, checking and publishing a listing (supabase/migrations/20270201000001_submissions.sql,
 * ADR-022): what the company and the moderators choose from and type. The database decides.
 */
import { parseClaims, type Claim } from "./assurance";
import { parseObjection, type Objection } from "./objections";

/** Why a moderator asks for changes or removes a listing. The codes are those of the database. */
export const REASONS: Record<string, string> = {
  unclear: "A buyer cannot tell what it does",
  missing_information: "Important information is missing",
  misleading: "Something could mislead a buyer",
  unsupported: "A statement needs support, such as how it was measured",
  wrong_category: "The industry, problem or type does not fit",
  image: "An image does not show the product, or is not suitable",
  rights: "It may use someone else's work or name",
  company_not_found: "We could not find the company in a register",
  not_a_solution: "It is not a robotics product, component or program",
  unlawful: "It may break the law or our rules",
  other: "Something else",
};

/** What the person who submits confirms. The database records its name, submission-1: new wording needs a new name. */
export const STATEMENT =
  "What we say here is true and up to date, we are allowed to publish it, and we agree that your staff check it and may refuse it";

/** What marketplace.company_gaps() can return. Both are fixed on the company's profile. */
export const COMPANY_GAPS: Record<string, string> = {
  company_summary: "a summary of the company",
  company_legal_name: "the legal name of the company, which is not published",
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** What a listing shows of the company. Empty text means that the company has not provided it. */
export interface CompanyDocument {
  name: string;
  summary: string;
  description: string;
  websiteUrl: string;
  countryCode: string;
  town: string;
  /** About standards for an organisation. Null in a copy from before we asked. */
  claims: Claim[] | null;
}

/** marketplace.company_document(), formats 1 and 2. A later format is not guessed at. */
export function parseCompanyDocument(data: unknown): CompanyDocument | null {
  if (!isRecord(data) || (data.format !== 1 && data.format !== 2) || typeof data.name !== "string") return null;
  return {
    name: data.name,
    summary: str(data.summary),
    description: str(data.description),
    websiteUrl: str(data.website_url),
    countryCode: str(data.country_code),
    town: str(data.town),
    claims: data.format === 2 ? parseClaims(data.claims) : null,
  };
}

/** What a moderator answered: asked for changes, or removed the listing. */
export interface Answer {
  /** The version it was about. */
  id: string;
  state: "changes_requested" | "removed";
  version: number;
  at: string;
  reasons: string[];
  note: string;
}

/** What the company objected to, by version. */
export interface VersionObjection extends Objection {
  versionId: string;
  version: number;
}

export interface ListingState {
  contentHash: string;
  /** The public part of the company profile, which is copied with the solution. */
  company: CompanyDocument;
  companyGaps: string[];
  /** Waiting to be checked. `changed`: the draft differs from it now. */
  submitted: { id: string; version: number; at: string; changed: boolean } | null;
  published: { version: number; at: string; slug: string; changed: boolean } | null;
  answer: Answer | null;
  objections: VersionObjection[];
}

function parseAnswer(data: unknown): Answer | null {
  if (!isRecord(data) || typeof data.version !== "number") return null;
  if (data.state !== "changes_requested" && data.state !== "removed") return null;
  return { id: str(data.id), state: data.state, version: data.version, at: str(data.at), reasons: strings(data.reasons), note: str(data.note) };
}

/** marketplace.solution_listing(), or null when it is not what we expect. */
export function parseListingState(data: unknown): ListingState | null {
  if (!isRecord(data) || typeof data.content_hash !== "string") return null;
  const { submitted: s, published: p } = data;
  const company = parseCompanyDocument(data.company);
  if (!company) return null;
  return {
    contentHash: data.content_hash,
    company,
    companyGaps: strings(data.company_gaps),
    submitted:
      isRecord(s) && typeof s.id === "string" && typeof s.version === "number"
        ? { id: s.id, version: s.version, at: str(s.at), changed: s.changed === true }
        : null,
    published:
      isRecord(p) && typeof p.slug === "string" && typeof p.version === "number"
        ? { version: p.version, at: str(p.at), slug: p.slug, changed: p.changed === true }
        : null,
    answer: parseAnswer(data.answer),
    objections: (Array.isArray(data.objections) ? data.objections : []).filter(isRecord).flatMap((o) => {
      const objection = parseObjection(o);
      return objection && typeof o.version_id === "string" && typeof o.version === "number"
        ? [{ ...objection, versionId: o.version_id, version: o.version }]
        : [];
    }),
  };
}

export const NOTE_MIN = 10;
export const NOTE_MAX = 1000;

export type RefusalInput =
  | { ok: true; reasons: string[]; note: string }
  | { ok: false; fieldErrors: { reasons?: string; note?: string } };

/** The reasons and the note that go with asking for changes or removing a listing. */
export function parseRefusal(chosen: readonly unknown[], text: unknown): RefusalInput {
  const reasons = [...new Set(chosen.filter((r): r is string => typeof r === "string" && Object.hasOwn(REASONS, r)))];
  const note = typeof text === "string" ? text.replace(/\r\n/g, "\n").trim() : "";
  const fieldErrors: { reasons?: string; note?: string } = {};
  if (reasons.length === 0) fieldErrors.reasons = "Choose at least one reason";
  if (note.length < NOTE_MIN || note.length > NOTE_MAX)
    fieldErrors.note = `Tell the company what is wrong, in ${NOTE_MIN} to ${NOTE_MAX.toLocaleString("en-GB")} characters`;
  return fieldErrors.reasons || fieldErrors.note ? { ok: false, fieldErrors } : { ok: true, reasons, note };
}
