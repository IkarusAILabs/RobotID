/**
 * Enquiries from a buyer to one company (supabase/migrations/20270206000001_marketplace_enquiries.sql,
 * ADR-028). The database decides who may send and read them. This file reads its answers and checks the
 * form early, so that mistakes are explained beside the field.
 */
import { amount, block, CURRENCIES, isCount, isDay, isPrice, line, number, type Checked } from "./commercial";

/** The wording beside the box on the form. Change the name with the wording, here and in send_enquiry(). */
export const CONSENT = "enquiry-1";

/** What the company says became of it. The buyer sees the second text. */
export const ENQUIRY_STATES: Record<string, { company: string; buyer: string }> = {
  new: { company: "New: we have not replied", buyer: "Sent. The company has not said that it replied" },
  replied: { company: "We have replied", buyer: "The company says that it has replied" },
  progressed: { company: "We have replied, and it goes further", buyer: "The company says that it goes further" },
  ended: { company: "It does not go further", buyer: "The company says that it does not go further" },
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number | null => (typeof v === "number" ? v : null);
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);
const stateOf = (v: unknown): string => (typeof v === "string" && Object.hasOwn(ENQUIRY_STATES, v) ? v : "new");

export interface Enquiry {
  id: string;
  at: string;
  company: string;
  solution: string;
  contactName: string;
  /** Empty for a moderator. */
  contactEmail: string;
  organisation: string;
  countryCode: string;
  place: string;
  problem: string;
  requirements: string;
  quantity: number | null;
  neededBy: string;
  budgetMin: number | null;
  budgetMax: number | null;
  currency: string;
  status: string;
}

/** The payload of studio_enquiry(), and the shared part of the others, or null when it is not what we expect. */
export function parseEnquiry(data: unknown): Enquiry | null {
  if (!isRecord(data) || typeof data.id !== "string") return null;
  return {
    id: data.id,
    at: str(data.at),
    company: str(data.company),
    solution: str(data.solution),
    contactName: str(data.contact_name),
    contactEmail: str(data.contact_email),
    organisation: str(data.organisation),
    countryCode: str(data.country_code),
    place: str(data.place),
    problem: str(data.problem),
    requirements: str(data.requirements),
    quantity: num(data.quantity),
    neededBy: str(data.needed_by),
    budgetMin: num(data.budget_min),
    budgetMax: num(data.budget_max),
    currency: str(data.currency),
    status: stateOf(data.status),
  };
}

export type SentEnquiry = Enquiry & { slug: string };

/** The payload of my_enquiries(), or null when it is not what we expect. */
export function parseMyEnquiries(data: unknown): SentEnquiry[] | null {
  if (!Array.isArray(data)) return null;
  return rows(data).flatMap((r) => {
    const e = parseEnquiry(r);
    return e ? [{ ...e, slug: str(r.slug) }] : [];
  });
}

export type ReceivedEnquiry = Enquiry & { companyId: string; reported: boolean };

/** The payload of company_enquiry(), or null when it is not what we expect. */
export function parseReceived(data: unknown): ReceivedEnquiry | null {
  const e = parseEnquiry(data);
  return e && isRecord(data) ? { ...e, companyId: str(data.company_id), reported: data.reported === true } : null;
}

export interface EnquiryList {
  page: number;
  pages: number;
  total: number;
  items: Pick<Enquiry, "id" | "at" | "solution" | "contactName" | "organisation" | "countryCode" | "status">[];
}

/** The payload of company_enquiries(), or null when it is not what we expect. */
export function parseEnquiryList(data: unknown): EnquiryList | null {
  if (!isRecord(data) || !Array.isArray(data.items)) return null;
  const total = num(data.total) ?? 0;
  return {
    page: num(data.page) ?? 1,
    pages: Math.max(1, Math.ceil(total / (num(data.size) ?? 50))),
    total,
    items: rows(data.items).flatMap((r) => {
      const e = parseEnquiry(r);
      return e ? [e] : [];
    }),
  };
}

/** "GBP 10,000 to 25,000". Empty when the buyer gave none. */
export function budgetText(e: Pick<Enquiry, "budgetMin" | "budgetMax" | "currency">): string {
  if (e.budgetMin !== null && e.budgetMax !== null)
    return e.budgetMin === e.budgetMax
      ? `${e.currency} ${amount(e.budgetMin)}`
      : `${e.currency} ${amount(e.budgetMin)} to ${amount(e.budgetMax)}`;
  if (e.budgetMin !== null) return `From ${e.currency} ${amount(e.budgetMin)}`;
  return e.budgetMax === null ? "" : `Up to ${e.currency} ${amount(e.budgetMax)}`;
}

const FIELDS = [
  "contact_name",
  "organisation",
  "country_code",
  "place",
  "problem",
  "requirements",
  "quantity",
  "needed_by",
  "budget_min",
  "budget_max",
  "currency",
] as const;
export type EnquiryInput = Record<(typeof FIELDS)[number], string>;

/** The same rules as send_enquiry(). today: YYYY-MM-DD. */
export function parseEnquiryForm(read: (name: string) => unknown, today: string): Checked<EnquiryInput> {
  const e: Record<string, string> = {};
  const texts = new Set<string>(["problem", "requirements"]);
  const numbers = new Set<string>(["quantity", "budget_min", "budget_max"]);
  const v = Object.fromEntries(
    FIELDS.map((f) => [f, texts.has(f) ? block(read(f)) : numbers.has(f) ? number(read(f)) : line(read(f))]),
  ) as EnquiryInput;
  if (v.contact_name.length < 2 || v.contact_name.length > 120) e.contact_name = "Enter your name, 2 to 120 characters";
  if (v.organisation.length > 200) e.organisation = "Use 200 characters or fewer for the organisation";
  if (!/^[A-Z]{2}$/.test(v.country_code)) e.country_code = "Choose the country where it will be used";
  if (v.place.length > 100) e.place = "Use 100 characters or fewer for the town or region";
  if (v.problem.length < 20 || v.problem.length > 2000) e.problem = "Describe the problem in 20 to 2,000 characters";
  if (v.requirements.length > 2000) e.requirements = "Use 2,000 characters or fewer for the requirements";
  if (v.quantity && !isCount(v.quantity, 1_000_000)) e.quantity = "Enter how many as a whole number, or leave it empty";
  if (v.needed_by) {
    const last = `${Number(today.slice(0, 4)) + 10}${today.slice(4)}`;
    if (!isDay(v.needed_by) || v.needed_by < today || v.needed_by >= last)
      e.needed_by = "Enter a day from today on, within ten years, or leave it empty";
  }
  if (v.budget_min && !isPrice(v.budget_min)) e.budget_min = "Enter the lowest amount as a number, such as 10000, or leave it empty";
  if (v.budget_max && !isPrice(v.budget_max)) e.budget_max = "Enter the highest amount as a number, such as 25000, or leave it empty";
  else if (v.budget_min && v.budget_max && !e.budget_min && Number(v.budget_max) < Number(v.budget_min))
    e.budget_max = "The highest amount has to be at least the lowest";
  if (v.budget_min || v.budget_max) {
    if (!CURRENCIES.includes(v.currency)) e.currency = "Choose the currency of the budget";
  } else v.currency = "";
  if (read("consent") !== CONSENT) e.consent = "Agree that the company gets this, or do not send it";
  return Object.keys(e).length > 0 ? { ok: false, fieldErrors: e } : { ok: true, value: v };
}
