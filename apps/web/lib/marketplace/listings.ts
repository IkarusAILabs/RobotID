/**
 * Published listings, and what moderators see of a submitted one (ADR-022). Both come from a locked
 * copy, never from a company's draft.
 */
import { parseAssurance, type Assurance } from "./assurance";
import { parseCommercial, type Commercial } from "./commercial";
import { parseSolutionDocument, stageOf, type SolutionDocument, type Term } from "./solutions";
import { parseCompanyDocument, type CompanyDocument } from "./submission";
import type { SolutionStage } from "@platform/content-schema";

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Where and when the company was found in a register. Says nothing about its solutions. */
export interface CompanyCheck {
  register: string;
  at: string;
}

export type Topic = Pick<Term, "code" | "name">;

const parseCheck = (v: unknown): CompanyCheck | null =>
  isRecord(v) && typeof v.register === "string" ? { register: v.register, at: str(v.at) } : null;
const parseTopics = (v: unknown): Topic[] => rows(v).map((t) => ({ code: str(t.code), name: str(t.name) }));

export interface ListingRow {
  slug: string;
  name: string;
  summary: string;
  stage: SolutionStage | null;
  company: string;
  countryCode: string;
}

/** The payload of marketplace_listings(), or null when it is not what we expect. */
export function parseListings(data: unknown): ListingRow[] | null {
  if (!Array.isArray(data)) return null;
  return rows(data)
    .filter((l) => typeof l.slug === "string" && typeof l.name === "string")
    .map((l) => ({
      slug: str(l.slug),
      name: str(l.name),
      summary: str(l.summary),
      stage: stageOf(l.stage),
      company: str(l.company),
      countryCode: str(l.country_code),
    }));
}

export interface PublishedListing {
  version: number;
  publishedAt: string;
  solution: SolutionDocument;
  company: CompanyDocument;
  check: CompanyCheck | null;
  topics: Topic[];
  securityTopics: Topic[];
  /** How far each statement is checked today. Not part of the copy. */
  assurance: Assurance;
  /** Price, delivery and output today. Not part of the copy either. */
  commercial: Commercial;
}

/** The payload of marketplace_listing(): "none" when nothing was ever published there, null when unreadable. */
export function parseListing(data: unknown): PublishedListing | "withdrawn" | "none" | null {
  if (data === null) return "none";
  if (!isRecord(data)) return null;
  if (data.state === "withdrawn") return "withdrawn";
  const solution = parseSolutionDocument(data.solution);
  const company = parseCompanyDocument(data.company);
  if (data.state !== "published" || !solution || !company) return null;
  return {
    version: num(data.version),
    publishedAt: str(data.published_at),
    solution,
    company,
    check: parseCheck(data.check),
    topics: parseTopics(data.topics),
    securityTopics: parseTopics(data.security_topics),
    assurance: parseAssurance(data.assurance),
    commercial: parseCommercial(data.commercial),
  };
}

export interface ModerationRow {
  id: string;
  name: string;
  company: string;
  version: number;
  at: string;
  /** Waiting ones only. */
  companyChecked: boolean;
}

/** The payload of studio_listings(), or null when it is not what we expect. */
export function parseModeration(data: unknown): { waiting: ModerationRow[]; published: ModerationRow[] } | null {
  if (!isRecord(data) || !Array.isArray(data.waiting) || !Array.isArray(data.published)) return null;
  const list = (v: unknown): ModerationRow[] =>
    rows(v)
      .filter((l) => typeof l.id === "string")
      .map((l) => ({
        id: str(l.id),
        name: str(l.name),
        company: str(l.company),
        version: num(l.version),
        at: str(l.at),
        companyChecked: l.company_checked === true,
      }));
  return { waiting: list(data.waiting), published: list(data.published) };
}

export const VERSION_STATES: Record<string, string> = {
  changes_requested: "Changes requested",
  superseded: "Replaced by a later version",
  withdrawn: "Withdrawn by the company",
  removed: "Removed by us",
  published: "Published",
};

export interface ModerationItem {
  id: string;
  /** The last two only while the company objects to the decision. */
  state: "submitted" | "published" | "changes_requested" | "removed";
  version: number;
  at: string;
  contentHash: string;
  solution: SolutionDocument;
  company: CompanyDocument;
  /** Parts that differ from the published version, or null when there is none. */
  changed: string[] | null;
  identity: {
    companyId: string;
    revision: number;
    name: string;
    legalName: string;
    registrationNumber: string;
    countryCode: string;
    websiteUrl: string;
  };
  check: CompanyCheck | null;
  earlier: { version: number; state: string; at: string; reasons: string[]; note: string }[];
  reasons: string[];
  note: string;
  topics: Topic[];
  securityTopics: Topic[];
  /** How far each statement is checked today. Not part of the copy. */
  assurance: Assurance;
  /** Price, delivery and output today. Not part of the copy either. */
  commercial: Commercial;
}

/** The payload of studio_listing(), or null when it is not what we expect. */
export function parseModerationItem(data: unknown): ModerationItem | null {
  if (!isRecord(data) || typeof data.id !== "string" || typeof data.content_hash !== "string") return null;
  const { state, identity } = data;
  const solution = parseSolutionDocument(data.solution);
  const company = parseCompanyDocument(data.company);
  if (state !== "submitted" && state !== "published" && state !== "changes_requested" && state !== "removed") return null;
  if (!solution || !company) return null;
  if (!isRecord(identity) || typeof identity.company_id !== "string" || typeof identity.revision !== "number") return null;
  return {
    id: data.id,
    state,
    version: num(data.version),
    at: str(data.at),
    contentHash: data.content_hash,
    solution,
    company,
    changed: Array.isArray(data.changed) ? strings(data.changed) : null,
    identity: {
      companyId: identity.company_id,
      revision: identity.revision,
      name: str(identity.name),
      legalName: str(identity.legal_name),
      registrationNumber: str(identity.registration_number),
      countryCode: str(identity.country_code),
      websiteUrl: str(identity.website_url),
    },
    check: parseCheck(data.check),
    earlier: rows(data.earlier).map((e) => ({
      version: num(e.version),
      state: str(e.state),
      at: str(e.at),
      reasons: strings(e.reasons),
      note: str(e.note),
    })),
    reasons: strings(data.reasons),
    note: str(data.note),
    topics: parseTopics(data.topics),
    securityTopics: parseTopics(data.security_topics),
    assurance: parseAssurance(data.assurance),
    commercial: parseCommercial(data.commercial),
  };
}
