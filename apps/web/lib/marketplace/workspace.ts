import { parseObjection, type Objection } from "./objections";

/**
 * Companies, members and invitations (supabase/migrations/20270130000001_companies.sql, ADR-019).
 * The database decides who may do what. This file reads its answers, checks form input early so
 * that mistakes are explained beside the field, and turns refusals into plain messages.
 */
export const COMPANY_ROLES = ["contributor", "admin", "owner"] as const;
export type CompanyRole = (typeof COMPANY_ROLES)[number];

export const ROLE_LABELS: Record<CompanyRole, string> = {
  contributor: "Contributor",
  admin: "Admin",
  owner: "Owner",
};

export const ROLE_HELP: Record<CompanyRole, string> = {
  contributor: "sees the company and its members, and writes its solutions",
  admin: "also changes the profile, deletes solutions and invites or removes contributors",
  owner: "also appoints and removes admins and owners, and can delete the company",
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const textOrNull = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);
const roleOf = (v: unknown): CompanyRole | undefined => COMPANY_ROLES.find((r) => r === v);

export interface CompanyLink {
  id: string;
  name: string;
  role: CompanyRole;
  /** False when nobody can use it: its last owner's account was erased, or we have suspended it. */
  active: boolean;
  /** Our message, when we have suspended it. */
  suspended: string | null;
  /** The suspension: the present one, or one that ended lately and that the company objected to. */
  suspension: { id: string; objection: Objection | null } | null;
  onlyOwner: boolean;
  /** Enquiries nobody has replied to yet. Null for contributors, who may not read them. */
  newEnquiries: number | null;
}

export interface CompanyInvitation {
  id: string;
  company: string;
  role: CompanyRole;
  expiresAt: string;
}

export interface Workspace {
  canCreate: boolean;
  companies: CompanyLink[];
  invites: CompanyInvitation[];
}

/** The payload of my_workspace(): "closed", what the person has, or null when it cannot be read. */
export function parseWorkspace(data: unknown): Workspace | "closed" | null {
  if (!isRecord(data) || typeof data.open !== "boolean") return null;
  if (!data.open) return "closed";
  const companies: CompanyLink[] = [];
  for (const c of rows(data.companies)) {
    const role = roleOf(c.role);
    if (!role || typeof c.id !== "string" || typeof c.name !== "string") continue;
    const s = c.suspension;
    companies.push({
      id: c.id,
      name: c.name,
      role,
      active: c.status === "active",
      suspended: c.status === "suspended" ? text(c.note) : null,
      suspension: isRecord(s) && typeof s.id === "string" ? { id: s.id, objection: parseObjection(s.objection) } : null,
      onlyOwner: c.only_owner === true,
      newEnquiries: typeof c.new_enquiries === "number" ? c.new_enquiries : null,
    });
  }
  const invites: CompanyInvitation[] = [];
  for (const i of rows(data.invites)) {
    const role = roleOf(i.role);
    if (!role || typeof i.id !== "string" || typeof i.company !== "string") continue;
    invites.push({ id: i.id, company: i.company, role, expiresAt: text(i.expires_at) });
  }
  return { canCreate: data.can_create === true, companies, invites };
}

export interface CompanyProfile {
  id: string;
  name: string;
  legalName: string;
  registrationNumber: string;
  summary: string;
  description: string;
  websiteUrl: string;
  contactEmail: string;
  countryCode: string;
  town: string;
  revision: number;
}

export interface CompanyMember {
  userId: string;
  email: string;
  role: CompanyRole;
  me: boolean;
}

export interface SentInvite {
  id: string;
  email: string;
  role: CompanyRole;
  expiresAt: string;
  expired: boolean;
}

export interface HistoryItem {
  id: number;
  at: string;
  text: string;
}

export interface CompanyWorkspace {
  company: CompanyProfile;
  role: CompanyRole;
  members: CompanyMember[];
  /** Null for contributors, who may not see them. */
  invites: SentInvite[] | null;
  history: HistoryItem[] | null;
}

/** One line of a company's history. People who have left are not named. */
export function describeEvent(e: { event: string; actor: string | null; subject: string | null; from: string | null; to: string | null }): string {
  const who = e.actor ?? "Someone who has left";
  const whom = e.subject ?? "someone who has left";
  const from = roleOf(e.from);
  const to = roleOf(e.to);
  const a = (r: CompanyRole | undefined) => (r ? `${r === "contributor" ? "a" : "an"} ${ROLE_LABELS[r].toLowerCase()}` : "a member");
  switch (e.event) {
    case "company_created":
      return `${who} set up the company`;
    case "company_updated":
      return `${who} changed the profile`;
    case "solution_created":
      return `${who} added a solution`;
    case "solution_updated":
      return `${who} changed a solution`;
    case "solution_deleted":
      return `${who} deleted a solution`;
    case "solution_image_added":
      return `${who} added an image to a solution`;
    case "solution_image_removed":
      return `${who} removed an image from a solution`;
    case "solution_submitted":
      return `${who} submitted a solution to be checked`;
    case "submission_cancelled":
      return `${who} took a submission back`;
    case "solution_withdrawn":
      return `${who} withdrew a listing`;
    // Our staff are not named.
    case "changes_requested":
      return "We asked for changes to a submitted solution";
    case "solution_published":
      return "We published a listing";
    case "solution_removed":
      return "We removed a listing";
    case "company_checked":
      return "We found the company in a register";
    case "company_check_removed":
      return "We took back our check of the company";
    case "company_suspended":
      return "We suspended the company";
    case "company_restored":
      return "We restored the company";
    case "objection_raised":
      return `${who} objected to a decision of ours`;
    case "offer_changed":
      return `${who} changed or confirmed the price and delivery time of a solution`;
    case "production_changed":
      return `${who} changed or confirmed the output of a solution`;
    case "evidence_added":
      return `${who} added a document as evidence`;
    case "evidence_withdrawn":
      return `${who} withdrew a document`;
    case "evidence_reviewed":
      return "We reviewed a document";
    case "enquiry_updated":
      return `${who} changed the state of an enquiry`;
    case "enquiry_opened":
      return "We read an enquiry that the company reported";
    case "objection_answered":
      return "We answered an objection";
    case "member_invited":
      return `${who} invited ${a(to)}`;
    case "invite_withdrawn":
      return `${who} withdrew an invitation for ${a(to)}`;
    case "invite_declined":
      return `An invitation for ${a(to)} was declined`;
    case "member_joined":
      return `${e.subject ?? "Someone who has left"} joined as ${a(to)}`;
    case "role_changed":
      return `${who} changed ${whom} from ${a(from)} to ${a(to)}`;
    case "member_removed":
      return `${who} removed ${a(from)}`;
    case "member_left":
      return `${from ? `${a(from).replace(/^a/, "A")}` : "A member"} left`;
    default:
      return "Something else changed";
  }
}

/** The payload of company_workspace(), or null when it is not what we expect. */
export function parseCompanyWorkspace(data: unknown): CompanyWorkspace | null {
  if (!isRecord(data) || !isRecord(data.company)) return null;
  const role = roleOf(data.role);
  const c = data.company;
  if (!role || typeof c.id !== "string" || typeof c.name !== "string" || typeof c.revision !== "number") return null;
  const members: CompanyMember[] = [];
  for (const m of rows(data.members)) {
    const r = roleOf(m.role);
    if (r && typeof m.user_id === "string") members.push({ userId: m.user_id, email: text(m.email), role: r, me: m.me === true });
  }
  const invites: SentInvite[] = [];
  for (const i of rows(data.invites)) {
    const r = roleOf(i.role);
    if (r && typeof i.id === "string")
      invites.push({ id: i.id, email: text(i.email), role: r, expiresAt: text(i.expires_at), expired: i.expired === true });
  }
  const history: HistoryItem[] = [];
  for (const h of rows(data.history)) {
    if (typeof h.id !== "number") continue;
    history.push({
      id: h.id,
      at: text(h.at),
      text: describeEvent({
        event: text(h.event),
        actor: textOrNull(h.actor),
        subject: textOrNull(h.subject),
        from: textOrNull(h.from),
        to: textOrNull(h.to),
      }),
    });
  }
  return {
    company: {
      id: c.id,
      name: c.name,
      legalName: text(c.legal_name),
      registrationNumber: text(c.registration_number),
      summary: text(c.summary),
      description: text(c.description),
      websiteUrl: text(c.website_url),
      contactEmail: text(c.contact_email),
      countryCode: text(c.country_code),
      town: text(c.town),
      revision: c.revision,
    },
    role,
    members,
    invites: Array.isArray(data.invites) ? invites : null,
    history: Array.isArray(data.history) ? history : null,
  };
}

// ---------------------------------------------------------------------------
// Form input
// ---------------------------------------------------------------------------
type Read = (name: string) => unknown;
type Errors = Record<string, string>;

function line(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function checkNameAndCountry(name: string, country: string, errors: Errors): void {
  if (name.length < 2 || name.length > 120) errors.name = "Enter the company name, 2 to 120 characters";
  if (!/^[A-Z]{2}$/.test(country)) errors.country = "Choose a country";
}

export type NewCompanyInput = { ok: true; name: string; country: string } | { ok: false; fieldErrors: Errors };

export function parseNewCompany(read: Read): NewCompanyInput {
  const name = line(read("name"));
  const country = line(read("country"));
  const errors: Errors = {};
  checkNameAndCountry(name, country, errors);
  return Object.keys(errors).length > 0 ? { ok: false, fieldErrors: errors } : { ok: true, name, country };
}

export type ProfileInput =
  | { ok: true; revision: number; profile: Omit<CompanyProfile, "id" | "revision"> }
  | { ok: false; fieldErrors: Errors };

/** The same rule as update_company(): https, a host with a dot, no sign-in name or quote marks. */
export const WEBSITE = /^https:\/\/[^\s/?#@<>"]+\.[^\s/?#@<>".]+(?:[/?#][^\s<>"]*)?$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function parseProfile(read: Read): ProfileInput {
  const raw = read("description");
  const description = typeof raw === "string" ? raw.replace(/\r\n/g, "\n").trim() : "";
  const profile = {
    name: line(read("name")),
    legalName: line(read("legalName")),
    registrationNumber: line(read("registrationNumber")),
    summary: line(read("summary")),
    description,
    websiteUrl: line(read("websiteUrl")),
    contactEmail: line(read("contactEmail")).toLowerCase(),
    countryCode: line(read("country")),
    town: line(read("town")),
  };
  const errors: Errors = {};
  checkNameAndCountry(profile.name, profile.countryCode, errors);
  if (profile.legalName.length > 200) errors.legalName = "Use 200 characters or fewer for the legal name";
  if (profile.registrationNumber.length > 40)
    errors.registrationNumber = "Use 40 characters or fewer for the registration number";
  if (profile.summary.length > 300) errors.summary = "Use 300 characters or fewer for the summary";
  if (profile.description.length > 4000) errors.description = "Use 4,000 characters or fewer for the description";
  if (profile.websiteUrl && (profile.websiteUrl.length > 300 || !WEBSITE.test(profile.websiteUrl)))
    errors.websiteUrl = "Enter a website address that starts with https://";
  if (profile.contactEmail && (profile.contactEmail.length > 254 || !EMAIL.test(profile.contactEmail)))
    errors.contactEmail = "Enter one contact address, like name@example.com";
  if (profile.town.length > 100) errors.town = "Use 100 characters or fewer for the town";
  const revision = Number(read("revision"));
  if (!Number.isInteger(revision) || revision < 1) errors.name ??= "Reload the page and try again";
  return Object.keys(errors).length > 0 ? { ok: false, fieldErrors: errors } : { ok: true, revision, profile };
}

/** Maps the exceptions of the company functions to plain messages. */
export function companyErrorMessage(error: unknown): string {
  const message = isRecord(error) || error instanceof Error ? text((error as { message?: unknown }).message) : "";
  const known: readonly [string, string][] = [
    ["mfa_required", "Use your authenticator app first, then try again."],
    ["not_authenticated", "Your session has ended. Sign in again."],
    ["not_authorised", "That is not possible. Your role may have changed, or it has been deleted: reload the page."],
    ["company_invite_required", "Setting up a company is by invitation, and you have none left."],
    ["too_many_companies", "One person can own five companies."],
    ["too_many_invites", "Twenty invitations are open already. Withdraw one first."],
    ["already_member", "That person is a member already."],
    ["member_not_found", "That person is not a member any more. Reload the page."],
    ["last_owner", "A company needs an owner. Make someone else an owner first."],
    ["invite_not_found", "That invitation is no longer valid."],
    ["name_mismatch", "Type the name exactly as it is shown."],
    ["too_many_solutions", "A company can have fifty solutions. Delete one first."],
    ["too_many_specifications", "A solution can have forty specifications."],
    ["too_many_images", "A solution can have ten images. Remove one first."],
    ["image_not_stored", "The image could not be stored. Reload the page and try again."],
    ["image_exists", "The solution already has this image."],
    ["image_not_found", "That image is gone. Reload the page."],
    ["stale", "This was changed after you opened it. Copy what you wrote, reload the page and add it again."],
    ["changed_since", "It has changed since you opened this page. Reload the page and read it again."],
    ["confirmation_required", "Confirm the statement first."],
    ["already_submitted", "A version is waiting to be checked already. Reload the page."],
    ["nothing_changed", "This is what is published already."],
    ["incomplete_document", "Enter the title of the document, who issued it and what it covers."],
    ["incomplete", "Something required is missing. Reload the page to see what."],
    ["submission_not_found", "Someone has dealt with it in the meantime. Reload the page."],
    ["not_published", "There is no listing to withdraw. Reload the page."],
    ["still_published", "Withdraw the listing before you delete the solution."],
    ["company_not_checked", "Check the company before you publish its listing."],
    // The first match counts, so a code comes before a shorter one that it starts with.
    ["company_changed_status", "Somebody has changed this in the meantime. Reload the page."],
    ["company_changed", "The company has changed its name or country since it submitted this. Ask it to submit again."],
    ["reasons_required", "Choose at least one reason."],
    ["note_required", "Tell the company what is wrong, in 10 to 1,000 characters."],
    ["team_only", "This preview is for our own team: only the address of someone with a staff role can be invited."],
    ["listing_not_found", "It is no longer there, so there is nothing to report."],
    ["already_reported", "You have reported this already. Our answer will appear under your reports."],
    ["too_many_visitor_reports", "We are getting many reports just now. Try again in an hour, or sign in and report it there."],
    ["rate_limited", "You have sent ten reports today. Please try again tomorrow."],
    ["report_reason_required", "Choose what is wrong."],
    ["details_required", "Describe the problem in 10 to 2,000 characters."],
    ["answer_required", "Answer the person who reported, in 10 to 1,000 characters."],
    ["report_not_found", "Someone has answered it in the meantime. Reload the page."],
    ["objection_required", "Say why you disagree, in 10 to 2,000 characters."],
    ["decision_not_found", "This decision no longer applies, so there is nothing to object to. Reload the page."],
    ["already_objected", "Your company has objected to this decision already. Reload the page."],
    ["own_decision", "You made this decision, submitted the listing or wrote the objection, so somebody else has to answer."],
    ["objection_answer_required", "Answer the company, in 10 to 1,000 characters."],
    ["objection_not_found", "Someone has answered it in the meantime. Reload the page."],
    ["invalid_framework", "Choose a standard or law from the list, or name one."],
    ["framework_listed", "We list this one, so choose it from the list. If you do not see it there, it is about an organisation and not a product, or the reverse."],
    ["framework_scope", "This one is about the other kind: an organisation is not a product. Choose another."],
    ["claim_exists", "There is a statement about this already. Change that one."],
    ["too_many_claims", "There can be thirty statements. Remove one first."],
    ["claim_not_found", "That statement is gone, or has no documents because it states nothing. Reload the page."],
    ["reason_required", "Say why it matters here, or why it does not apply."],
    ["detail_required", "Say how it is done, what is missing, or why it does not apply."],
    ["invalid_size", "The file is empty or over 8 MB."],
    ["invalid_dates", "Check the dates: the day it was issued, and a later one if it expires."],
    ["rights_required", "Confirm that you may give us the document."],
    ["file_not_stored", "The file could not be stored. Reload the page and try again."],
    ["document_exists", "You have added this file already."],
    ["too_many_documents_for_claim", "A statement can have five documents."],
    ["too_many_documents", "A company can have a hundred documents. Withdraw one first."],
    ["document_not_found", "That document is gone. Reload the page."],
    ["document_expired", "The document has expired, so it cannot be verified."],
    ["evidence_not_found", "It is no longer waiting or published, or the document has been withdrawn. Go back to the list."],
    ["product_version_missing", "The listing does not say which version of the product this is about, so it cannot be verified."],
    ["not_independent", "A document of this kind is not an independent assessment. Choose another answer."],
    ["checks_required", "Confirm each thing you checked."],
    ["second_reviewer", "You have given the first of two opinions. Another reviewer has to agree."],
    ["too_many_changes", "These numbers were changed twenty times today. Please try again tomorrow."],
    ["price_incomplete", "A price needs a currency, and how it is sold."],
    ["invalid_price_covers", "“What the price covers” is too long or is not plain text."],
    ["invalid_price", "Enter the price as a number, such as 12500."],
    ["invalid_offer", "Check the price, the smallest order and the delivery time. One of the numbers is missing or too high."],
    ["production_date", "What was reached is today or earlier, and a plan is later."],
    ["invalid_production", "Check the number of units, the period and the dates."],
    ["invalid_sales_regions", "Choose “Worldwide” alone, or the regions without it."],
    ["open_incomplete", "“Open” needs the name of the licence and where the source is published."],
    ["openness_detail", "Say which part is open, or why it does not apply."],
    ["invalid_release_date", "Enter the day of the last release, not one in the future."],
    ["invalid_openness", "Check the answers about openness. One is missing something."],
    ["consent_required", "Agree that the company gets this, or do not send it."],
    ["consent_company", "The listing names another company now. Go back to the listing and read it again."],
    ["contact_name_required", "Enter your name."],
    ["problem_required", "Describe the problem in 20 to 2,000 characters."],
    ["invalid_quantity", "Enter how many as a whole number, up to 1,000,000."],
    ["invalid_needed_by", "Enter a day from today on, within ten years."],
    ["invalid_budget", "Check the budget: two amounts, the lower one first, and the currency."],
    ["email_unconfirmed", "Your email address is not confirmed, so the company could not reply."],
    ["listing_gone", "This listing is no longer published, so nothing was sent."],
    ["own_company", "You belong to this company."],
    ["already_sent", "You have written to the company about this already, and it has not said that it replied. You find it under your enquiries."],
    ["enquiry_limit", "You can send five enquiries a day. Please try again tomorrow."],
    ["enquiry_busy", "Too many enquiries were sent today. Nothing was sent. Please try again tomorrow."],
    ["enquiry_not_found", "This enquiry is no longer there. Reload the page."],
    ["enquiry_changed", "Somebody has changed it in the meantime, or the buyer took it back. Reload the page."],
    ["enquiry_reported", "Your company has reported this enquiry already. We have not answered yet."],
    ["marketplace_off", "Open the preview before you invite anyone."],
    ["invalid_email", "Enter one email address, like name@example.com."],
    ["invalid_", "One of the entries is too long or is not plain text."],
  ];
  return known.find(([code]) => message.startsWith(code))?.[1] ?? "The change was not saved. Please try again.";
}

export interface CompanyInvitesAdmin {
  companies: number;
  invites: { id: string; email: string; expiresAt: string; expired: boolean }[];
}

/** The payload of admin_company_invites(), or null when it is not what we expect. */
export function parseCompanyInvitesAdmin(data: unknown): CompanyInvitesAdmin | null {
  if (!isRecord(data) || !Array.isArray(data.invites)) return null;
  return {
    companies: typeof data.companies === "number" ? data.companies : 0,
    invites: rows(data.invites)
      .filter((i) => typeof i.id === "string")
      .map((i) => ({ id: text(i.id), email: text(i.email), expiresAt: text(i.expires_at), expired: i.expired === true })),
  };
}
