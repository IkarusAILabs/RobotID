/**
 * Searching published listings (supabase/migrations/20270205000001_marketplace_search.sql, ADR-027).
 * A search is its web address, so it can be shared and works without JavaScript. We store no searches.
 */
import type { SolutionStage } from "@platform/content-schema";
import { CURRENCIES, parseCommercial, PRICING_MODELS, REGIONS, type Commercial } from "./commercial";
import { stageOf, STAGE_LABELS } from "./solutions";

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);

/** What search_solutions() takes, by its own names. */
export type Filters = { [key: string]: string | number | boolean | string[] };
export type Params = Record<string, string | string[] | undefined>;
export const QUERY_MAX = 200;
export const COMPARE_MAX = 3;

/** How far something has to be checked to count. In the order of the database. */
export const EVIDENCE_LEVELS: Record<string, string> = {
  supplier_declared: "The company says so",
  document_supplied: "There is at least a document for it",
  document_verified: "We have read the document and confirmed it",
  independently_assessed: "An independent body has assessed it",
};

/** What is in the address, as typed. Shown again in the form. */
export interface SearchForm {
  q: string;
  problem: string;
  industry: string;
  type: string;
  stage: string[];
  topic: string[];
  standard: string;
  evidence: string;
  price: string;
  currency: string;
  model: string;
  region: string;
  weeks: string;
  output: string;
  measure: string;
  least: string;
  most: string;
  unstated: boolean;
  /** Listings already chosen for a comparison. */
  s: string[];
  page: number;
}

export interface Search {
  form: SearchForm;
  filters: Filters;
  /** How many filters are in use. */
  used: number;
  /** What we could not use, so that nobody thinks it was applied. */
  ignored: string[];
}

const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? "") : (v ?? "")).replace(/\s+/g, " ").trim();
const all = (v: string | string[] | undefined): string[] => [...new Set((Array.isArray(v) ? v : v ? [v] : []).map((x) => x.trim()).filter(Boolean))];
const CODE = /^[a-z][a-z0-9_]{1,40}$/;
const SLUG = /^[a-z0-9-]{1,160}$/;
/** People write 12,500 for twelve thousand five hundred. */
const plain = (v: string): string => v.replace(/,(?=\d{3}(?:\D|$))/g, "").replace(/ /g, "");
const isNumber = (v: string): boolean => /^-?\d{1,9}(\.\d{1,6})?$/.test(v);
const isPositive = (v: string): boolean => isNumber(v) && Number(v) > 0;

/** Reads the address. Whatever is incomplete is left out and named. */
export function parseSearch(params: Params): Search {
  const code = (name: string): string => (CODE.test(first(params[name])) ? first(params[name]) : "");
  const page = first(params.page);
  const form: SearchForm = {
    q: first(params.q).slice(0, QUERY_MAX),
    problem: code("problem"),
    industry: code("industry"),
    type: code("type"),
    stage: all(params.stage).filter((x) => Object.hasOwn(STAGE_LABELS, x)),
    topic: all(params.topic).filter((x) => CODE.test(x)).slice(0, 20),
    standard: code("standard"),
    evidence: Object.hasOwn(EVIDENCE_LEVELS, first(params.evidence)) ? first(params.evidence) : "",
    price: plain(first(params.price)),
    currency: CURRENCIES.includes(first(params.currency)) ? first(params.currency) : "",
    model: Object.hasOwn(PRICING_MODELS, first(params.model)) ? first(params.model) : "",
    region: Object.hasOwn(REGIONS, first(params.region)) ? first(params.region) : "",
    weeks: plain(first(params.weeks)),
    output: plain(first(params.output)),
    measure: code("measure"),
    least: plain(first(params.least)),
    most: plain(first(params.most)),
    unstated: first(params.unstated) === "yes",
    s: chosen(params),
    page: /^[1-9]\d{0,2}$/.test(page) ? Number(page) : 1,
  };
  const ignored: string[] = [];
  const filters: Filters = {};
  let used = 0;
  const apply = (values: Filters): void => {
    used += 1;
    Object.assign(filters, values);
  };
  if (form.problem) apply({ problem: form.problem });
  if (form.industry) apply({ industry: form.industry });
  if (form.type) apply({ robot_type: form.type });
  if (form.stage.length > 0) apply({ stages: form.stage });
  if (form.topic.length > 0) apply({ topics: form.topic });
  if (form.standard) apply({ framework: form.standard });
  if (form.evidence) apply({ evidence: form.evidence });
  if (form.price || form.currency || form.model) {
    if (isPositive(form.price) && form.currency && form.model)
      apply({ price_most: Number(form.price), currency: form.currency, pricing_model: form.model });
    else ignored.push("The price. It needs an amount, a currency and how the solution is sold.");
  }
  if (form.region) apply({ region: form.region });
  if (form.weeks) {
    if (/^\d{1,3}$/.test(form.weeks)) apply({ weeks_most: Number(form.weeks) });
    else ignored.push("The delivery time. Enter whole weeks.");
  }
  if (form.output) {
    if (isPositive(form.output)) apply({ output_least: Number(form.output) });
    else ignored.push("The production capacity. Enter a number of units a month.");
  }
  if (form.measure || form.least || form.most) {
    const numbers = [form.least, form.most].filter(Boolean);
    if (form.measure && numbers.length > 0 && numbers.every(isNumber)) {
      apply({
        measure: form.measure,
        ...(form.least ? { measure_least: Number(form.least) } : {}),
        ...(form.most ? { measure_most: Number(form.most) } : {}),
      });
    } else ignored.push("The measured value. It needs what was measured, and a number for at least or at most.");
  }
  if (form.unstated) filters.unstated = true;
  return { form, filters, used, ignored };
}

/** The listings in the address of a comparison. The page shows the first three, and says so. */
export function chosen(params: Params): string[] {
  return all(params.s).filter((x) => SLUG.test(x)).slice(0, 10);
}

/** The address of the same search with something changed. Empty values are left out. */
export function searchHref(form: SearchForm, change: Partial<SearchForm> = {}): string {
  const p = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...form, page: 1, ...change })) {
    if (Array.isArray(value)) value.forEach((v) => p.append(key, v));
    else if (value === true) p.set(key, "yes");
    else if (key === "page" ? value !== 1 : Boolean(value)) p.set(key, String(value));
  }
  const query = p.toString();
  return query ? `/solutions?${query}` : "/solutions";
}

export interface Choice {
  code: string;
  kind: string;
  name: string;
  unit: string;
  listings: number;
}

export interface FoundListing {
  slug: string;
  name: string;
  summary: string;
  stage: SolutionStage | null;
  company: string;
  countryCode: string;
  problems: string[];
  /** How many of the words it has. */
  matched: number;
  /** Shown although it does not say whether it fits a filter. */
  unstated: boolean;
  commercial: Commercial;
}

export interface Found {
  /** Words that were searched: without "the" and "of", and at most twenty. */
  words: number;
  wordsLeftOut: number;
  page: number;
  pages: number;
  total: number;
  /** Listings that fit as far as they say, and leave something out that a filter asks for. */
  unstated: number;
  results: FoundListing[];
  choices: Choice[];
  frameworks: { code: string; name: string }[];
}

/** The payload of search_solutions(), or null when it is not what we expect. */
export function parseFound(data: unknown): Found | null {
  if (!isRecord(data) || !Array.isArray(data.results) || typeof data.total !== "number") return null;
  const size = num(data.size) || 24;
  return {
    words: num(data.words),
    wordsLeftOut: num(data.words_left_out),
    page: num(data.page) || 1,
    pages: Math.max(1, Math.ceil(data.total / size)),
    total: data.total,
    unstated: num(data.unstated),
    results: rows(data.results)
      .filter((l) => typeof l.slug === "string" && typeof l.name === "string")
      .map((l) => ({
        slug: str(l.slug),
        name: str(l.name),
        summary: str(l.summary),
        stage: stageOf(l.stage),
        company: str(l.company),
        countryCode: str(l.country_code),
        problems: rows(l.terms)
          .filter((t) => t.kind === "problem")
          .map((t) => str(t.name)),
        matched: num(l.matched),
        unstated: l.unstated === true,
        commercial: parseCommercial(l.commercial),
      })),
    choices: rows(data.terms).map((t) => ({
      code: str(t.code),
      kind: str(t.kind),
      name: str(t.name),
      unit: str(t.unit),
      listings: num(t.listings),
    })),
    frameworks: rows(data.frameworks).map((f) => ({ code: str(f.code), name: str(f.name) })),
  };
}
