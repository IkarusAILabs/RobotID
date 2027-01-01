/**
 * Commercial terms and openness (supabase/migrations/20270204000001_marketplace_commercial.sql, ADR-026):
 * reads what the database returns, and checks form input early. Numbers change without a new version
 * and always carry their date. Everything here is the company's own statement.
 */
import { WEBSITE } from "./workspace";

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number | null => (typeof v === "number" ? v : null);
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);
const has = (list: Record<string, unknown>, v: unknown): v is string => typeof v === "string" && Object.hasOwn(list, v);

/** How it is sold, and what one price is for. */
export const PRICING_MODELS: Record<string, { label: string; per: string }> = {
  purchase: { label: "Bought, one price for each unit", per: "for one unit" },
  lease_month: { label: "Leased or rented, by the month", per: "for one unit and month" },
  lease_year: { label: "Leased or rented, by the year", per: "for one unit and year" },
  service_month: { label: "As a service, by the month", per: "a month" },
  service_year: { label: "As a service, by the year", per: "a year" },
  use_hour: { label: "Paid by use, by the hour", per: "for one hour of use" },
  use_task: { label: "Paid by use, by the task", per: "for one task" },
};
export const PRICE_ANSWERS: Record<string, string> = {
  stated: "We give an indicative price",
  on_request: "On request",
  not_disclosed: "We do not disclose this",
};
export const NUMBER_ANSWERS: Record<string, string> = { stated: "We give a number", not_disclosed: "We do not disclose this" };
export const OUTPUT_ANSWERS: Record<string, string> = { ...NUMBER_ANSWERS, not_applicable: "It does not apply" };
export const CURRENCIES =
  "GBP EUR USD AUD BRL CAD CHF CNY CZK DKK HKD HUF ILS INR JPY KRW MXN NOK NZD PLN RON SEK SGD TRY TWD ZAR".split(" ");
export const PERIODS: Record<string, string> = { week: "a week", month: "a month", year: "a year" };
export const OUTPUT_KINDS = ["current", "demonstrated", "planned"] as const;
export type OutputKind = (typeof OUTPUT_KINDS)[number];

export const REGIONS: Record<string, string> = {
  worldwide: "Worldwide",
  united_kingdom: "United Kingdom",
  european_union: "European Union",
  europe_other: "Rest of Europe",
  north_america: "North America",
  latin_america: "Latin America and the Caribbean",
  middle_east: "Middle East",
  africa: "Africa",
  asia: "Asia",
  oceania: "Oceania",
};

export const PARTS = { hardware: "Hardware design", firmware: "Firmware", software: "Software" } as const;
export type Part = keyof typeof PARTS;
export const OPENNESS: Record<string, string> = {
  open: "Open: the source of all of it is published, and others may use, change and pass it on, also commercially",
  partly: "Partly open: some of it, or under narrower terms",
  closed: "Not open",
  not_disclosed: "We do not disclose this",
  not_applicable: "It does not apply",
};
export const UPKEEP: Record<string, string> = {
  active: "Actively maintained",
  occasional: "Changed now and then",
  stopped: "No longer maintained",
};

/** The terms that need words, in the order of the form. Names and limits are those of update_solution_terms(). */
export const TERM_FIELDS = [
  { name: "price_covers", kind: "text", max: 1000, label: "What the price covers", hint: "And what costs extra, such as installation, training or a subscription." },
  { name: "customisation", kind: "text", max: 1000, label: "What can be adapted", hint: "For one customer, and what stays as it is." },
  { name: "warranty", kind: "text", max: 1000, label: "Warranty", hint: "How long it lasts, what it covers and what ends it." },
  { name: "maintenance", kind: "text", max: 1000, label: "Maintenance", hint: "What is needed, how often, and who can do it." },
  { name: "spare_parts", kind: "text", max: 1000, label: "Spare parts", hint: "Which there are, and for how long you supply them." },
  { name: "support", kind: "text", max: 1000, label: "Support", hint: "How customers reach it, when, and in which languages. Say whether it costs extra." },
  { name: "manufacturing_place", kind: "line", max: 120, label: "Place where it is made", hint: "Only if you want to publish it, such as a town." },
  { name: "sales_notes", kind: "line", max: 300, label: "Exceptions to where you sell it" },
  { name: "sales_url", kind: "url", max: 300, label: "Page where a buyer can ask you", hint: "On your own website. Starts with https://. Do not give the address of a person." },
] as const satisfies readonly { name: string; kind: "line" | "text" | "url"; max: number; label: string; hint?: string }[];
export type TermField = (typeof TERM_FIELDS)[number]["name"];

export interface Terms {
  /** Empty text means that the company has not provided it. */
  texts: Record<TermField, string>;
  country: string;
  regions: string[];
}

export interface OpenPart {
  part: Part;
  openness: string;
  licence: string;
  repositoryUrl: string;
  upkeep: string;
  lastRelease: string;
  lastReleaseOn: string;
  detail: string;
}

/** The terms in a copy or draft of format 3 or later. */
export function parseTerms(data: Record<string, unknown>): Terms {
  return {
    texts: Object.fromEntries(TERM_FIELDS.map((f) => [f.name, str(data[f.name])])) as Record<TermField, string>,
    country: str(data.manufacturing_country),
    regions: (Array.isArray(data.sales_regions) ? data.sales_regions : []).filter((r) => has(REGIONS, r)),
  };
}

export function parseOpenParts(data: unknown): OpenPart[] {
  return rows(data).flatMap((p) =>
    has(PARTS, p.part) && has(OPENNESS, p.openness)
      ? [
          {
            part: p.part as Part,
            openness: p.openness,
            licence: str(p.licence),
            repositoryUrl: str(p.repository_url),
            upkeep: str(p.upkeep),
            lastRelease: str(p.last_release),
            lastReleaseOn: str(p.last_release_on),
            detail: str(p.detail),
          },
        ]
      : [],
  );
}

/** When numbers were given. `old`: more than a year ago, as the database works it out. */
interface Dated {
  id: number;
  at: string;
  old: boolean;
}
export interface Offer extends Dated {
  model: string;
  priceAnswer: string;
  priceMin: number | null;
  priceMax: number | null;
  currency: string;
  orderAnswer: string;
  order: number | null;
  leadAnswer: string;
  leadMin: number | null;
  leadMax: number | null;
}
export interface Output extends Dated {
  kind: OutputKind;
  answer: string;
  units: number | null;
  per: string;
  onDate: string;
  /** A plan whose date is over. */
  passed: boolean;
}
export interface Commercial {
  offer: Offer | null;
  production: Output[];
}

/** marketplace.commercial_document(). Anything missing is shown as not provided. */
export function parseCommercial(data: unknown): Commercial {
  if (!isRecord(data)) return { offer: null, production: [] };
  const o = data.offer;
  return {
    offer:
      isRecord(o) && typeof o.id === "number"
        ? {
            id: o.id,
            at: str(o.at),
            old: o.old === true,
            model: str(o.pricing_model),
            priceAnswer: str(o.price_answer),
            priceMin: num(o.price_min),
            priceMax: num(o.price_max),
            currency: str(o.currency),
            orderAnswer: str(o.min_order_answer),
            order: num(o.min_order),
            leadAnswer: str(o.lead_time_answer),
            leadMin: num(o.lead_weeks_min),
            leadMax: num(o.lead_weeks_max),
          }
        : null,
    production: rows(data.production).flatMap((p) => {
      const kind = OUTPUT_KINDS.find((k) => k === p.kind);
      return kind && typeof p.id === "number"
        ? [
            {
              id: p.id,
              at: str(p.at),
              old: p.old === true,
              kind,
              answer: str(p.answer),
              units: num(p.units),
              per: str(p.per),
              onDate: str(p.on_date),
              passed: p.passed === true,
            },
          ]
        : [];
    }),
  };
}

// ---------------------------------------------------------------------------
// As text. An empty result means "not provided".
// ---------------------------------------------------------------------------
const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const pence = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const amount = (v: number): string => (Number.isInteger(v) ? whole : pence).format(v);
const weeks = (n: number): string => (n === 1 ? "1 week" : `${whole.format(n)} weeks`);

export function priceText(o: Offer | null): string {
  if (o?.priceAnswer === "on_request") return "On request";
  if (o?.priceAnswer === "not_disclosed") return "Not disclosed";
  if (o?.priceAnswer !== "stated" || o.priceMin === null) return "";
  const range = o.priceMax === null ? "" : ` to ${amount(o.priceMax)}`;
  const per = has(PRICING_MODELS, o.model) ? ` ${PRICING_MODELS[o.model]!.per}` : "";
  return `About ${o.currency} ${amount(o.priceMin)}${range}${per}, without tax`;
}

export function orderText(o: Offer | null): string {
  if (o?.orderAnswer === "not_disclosed") return "Not disclosed";
  if (o?.orderAnswer !== "stated" || o.order === null) return "";
  return o.order === 1 ? "1 unit" : `${whole.format(o.order)} units`;
}

export function leadText(o: Offer | null): string {
  if (o?.leadAnswer === "not_disclosed") return "Not disclosed";
  if (o?.leadAnswer !== "stated" || o.leadMin === null) return "";
  if (o.leadMax !== null) return `Usually ${whole.format(o.leadMin)} to ${weeks(o.leadMax)}`;
  return o.leadMin === 0 ? "Usually less than a week" : `Usually about ${weeks(o.leadMin)}`;
}

/** "200 units a month", without saying whether that is real, reached or planned: the page has to. */
export function outputText(p: Output | undefined): string {
  if (p?.answer === "not_disclosed") return "Not disclosed";
  if (p?.answer === "not_applicable") return "Not applicable";
  if (p?.answer !== "stated" || p.units === null) return "";
  return `${p.units === 1 ? "1 unit" : `${whole.format(p.units)} units`} ${PERIODS[p.per] ?? ""}`.trim();
}

// ---------------------------------------------------------------------------
// Form input. Field names are the keys of the errors and the IDs of the inputs.
// ---------------------------------------------------------------------------
type Read = (name: string) => unknown;
type Errors = Record<string, string>;
export type Checked<T> = { ok: true; value: T } | { ok: false; fieldErrors: Errors };

export const line = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
export const block = (v: unknown): string => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");
const result = <T>(value: T, errors: Errors): Checked<T> =>
  Object.keys(errors).length > 0 ? { ok: false, fieldErrors: errors } : { ok: true, value };
/** People write 12,500 for twelve thousand five hundred. */
export const number = (v: unknown): string => line(v).replace(/,(?=\d{3}(?:\D|$))/g, "").replace(/ /g, "");
export const isCount = (v: string, max: number): boolean => /^\d{1,9}$/.test(v) && Number(v) >= 1 && Number(v) <= max;
export const isPrice = (v: string): boolean => /^\d{1,9}(\.\d{1,2})?$/.test(v) && Number(v) > 0;
export const isDay = (v: string): boolean => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

const OFFER_FIELDS = [
  "pricing_model",
  "price_answer",
  "price_min",
  "price_max",
  "currency",
  "min_order_answer",
  "min_order",
  "lead_time_answer",
  "lead_weeks_min",
  "lead_weeks_max",
] as const;
export type OfferInput = Record<(typeof OFFER_FIELDS)[number], string>;

/** Refuses a number whose answer says that there is none, so that nothing typed is dropped. */
export function parseOffer(read: Read): Checked<OfferInput> {
  const e: Errors = {};
  const numbers = new Set<string>(["price_min", "price_max", "min_order", "lead_weeks_min", "lead_weeks_max"]);
  const v = Object.fromEntries(OFFER_FIELDS.map((f) => [f, numbers.has(f) ? number(read(f)) : line(read(f))])) as OfferInput;
  const gives = "Choose “We give a number” as well, or remove the number";
  if (v.pricing_model && !has(PRICING_MODELS, v.pricing_model)) e.pricing_model = "Choose how it is sold from the list";
  if (v.price_answer === "stated") {
    if (!isPrice(v.price_min)) e.price_min = "Enter the price as a number, such as 12500";
    if (v.price_max && !isPrice(v.price_max)) e.price_max = "Enter the upper price as a number, or leave it empty";
    else if (v.price_max && !(Number(v.price_max) > Number(v.price_min))) e.price_max = "The upper price has to be higher than the price";
    if (!CURRENCIES.includes(v.currency)) e.currency = "Choose the currency";
    if (!v.pricing_model) e.pricing_model = "Say how it is sold, so that a buyer knows what the price is for";
  } else if (v.price_min || v.price_max) e.price_answer = "Choose “We give an indicative price” as well, or remove the amount";
  if (v.min_order_answer === "stated") {
    if (!isCount(v.min_order, 1_000_000)) e.min_order = "Enter the smallest order as a whole number, such as 1";
  } else if (v.min_order) e.min_order_answer = gives;
  if (v.lead_time_answer === "stated") {
    const isWeeks = (x: string) => /^\d{1,3}$/.test(x) && Number(x) <= 520;
    if (!isWeeks(v.lead_weeks_min)) e.lead_weeks_min = "Enter the delivery time in whole weeks, up to 520";
    if (v.lead_weeks_max && !isWeeks(v.lead_weeks_max)) e.lead_weeks_max = "Enter the longest time in whole weeks, or leave it empty";
    else if (v.lead_weeks_max && !(Number(v.lead_weeks_max) > Number(v.lead_weeks_min)))
      e.lead_weeks_max = "The longest delivery time has to be longer than the shortest";
  } else if (v.lead_weeks_min || v.lead_weeks_max) e.lead_time_answer = gives;
  if (v.price_answer !== "stated") v.currency = "";
  return result(v, e);
}

export type OutputInput = Record<OutputKind, { answer: string; units: string; per: string; on_date: string }>;

/** `today` as YYYY-MM-DD. What was reached is today or earlier, and a plan is later. */
export function parseProduction(read: Read, today: string): Checked<OutputInput> {
  const e: Errors = {};
  const value = {} as OutputInput;
  for (const kind of OUTPUT_KINDS) {
    const v = {
      answer: line(read(`${kind}_answer`)),
      units: number(read(`${kind}_units`)),
      per: line(read(`${kind}_per`)),
      on_date: kind === "current" ? "" : line(read(`${kind}_on_date`)),
    };
    value[kind] = v;
    if (v.answer !== "stated") {
      if (v.units || v.on_date) e[`${kind}_answer`] = "Choose “We give a number” as well, or remove the number and the date";
      v.per = "";
      continue;
    }
    if (!isCount(v.units, 100_000_000)) e[`${kind}_units`] = "Enter the number of units as a whole number";
    if (!has(PERIODS, v.per)) e[`${kind}_per`] = "Say whether that is in a week, a month or a year";
    if (kind === "demonstrated" && (!isDay(v.on_date) || v.on_date > today))
      e.demonstrated_on_date = "Enter the day it was reached. It cannot be in the future";
    if (kind === "planned" && (!isDay(v.on_date) || v.on_date <= today)) e.planned_on_date = "Enter the day it is planned from, after today";
  }
  return result(value, e);
}

export type TermsInput = { fields: Record<TermField | "manufacturing_country", string>; regions: string[] };

export function parseTermsForm(read: Read, chosen: readonly unknown[]): Checked<TermsInput> {
  const e: Errors = {};
  const fields = { manufacturing_country: line(read("manufacturing_country")) } as TermsInput["fields"];
  for (const f of TERM_FIELDS) {
    const text = f.kind === "text" ? block(read(f.name)) : line(read(f.name));
    fields[f.name] = text;
    if (text.length > f.max) e[f.name] = `${f.label}: use ${f.max.toLocaleString("en-GB")} characters or fewer`;
    else if (f.kind === "url" && text && !WEBSITE.test(text)) e[f.name] = `${f.label}: enter an address that starts with https://`;
  }
  const regions = [...new Set(chosen.filter((r): r is string => has(REGIONS, r)))];
  if (regions.includes("worldwide") && regions.length > 1) e.sales_regions = "Choose “Worldwide” alone, or the regions without it";
  return result({ fields, regions }, e);
}

export type OpennessInput = Partial<
  Record<Part, Record<"openness" | "licence" | "repository_url" | "upkeep" | "last_release" | "last_release_on" | "detail", string>>
>;

/** A part without an answer is left out. Refuses what the database would have to drop. */
export function parseOpenness(read: Read, today: string): Checked<OpennessInput> {
  const e: Errors = {};
  const value: OpennessInput = {};
  for (const part of Object.keys(PARTS) as Part[]) {
    const name = PARTS[part];
    const v = {
      openness: line(read(`${part}_openness`)),
      licence: line(read(`${part}_licence`)),
      repository_url: line(read(`${part}_repository_url`)),
      upkeep: line(read(`${part}_upkeep`)),
      last_release: line(read(`${part}_last_release`)),
      last_release_on: line(read(`${part}_last_release_on`)),
      detail: block(read(`${part}_detail`)),
    };
    const source = v.licence || v.repository_url || v.upkeep || v.last_release || v.last_release_on;
    if (!has(OPENNESS, v.openness)) {
      if (source || v.detail) e[`${part}_openness`] = `${name}: choose an answer, or remove the rest`;
      continue;
    }
    value[part] = v;
    const open = v.openness === "open" || v.openness === "partly";
    if (!open && source) e[`${part}_openness`] = `${name}: a licence, address or release goes only with “Open” or “Partly open”`;
    if (v.openness === "open" && !v.licence) e[`${part}_licence`] = `${name}: name the licence`;
    if (v.openness === "open" && !v.repository_url) e[`${part}_repository_url`] = `${name}: say where the source is published`;
    if (v.openness === "partly" && !v.detail) e[`${part}_detail`] = `${name}: say which part is open, and under which terms`;
    if (v.openness === "not_applicable" && !v.detail) e[`${part}_detail`] = `${name}: say why it does not apply`;
    if (v.openness === "not_disclosed" && v.detail) e[`${part}_detail`] = `${name}: remove the text, or choose another answer`;
    if (v.licence.length > 80) e[`${part}_licence`] = `${name}: use 80 characters or fewer for the licence`;
    if (v.repository_url && (v.repository_url.length > 300 || !WEBSITE.test(v.repository_url)))
      e[`${part}_repository_url`] = `${name}: enter an address that starts with https://`;
    if (v.last_release.length > 40) e[`${part}_last_release`] = `${name}: use 40 characters or fewer for the release`;
    if (v.last_release_on && (!isDay(v.last_release_on) || v.last_release_on > today))
      e[`${part}_last_release_on`] = `${name}: enter the day of the last release, not one in the future`;
    if (v.detail.length > 1000) e[`${part}_detail`] = `${name}: use 1,000 characters or fewer`;
  }
  return result(value, e);
}
