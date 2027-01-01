/**
 * Solutions (supabase/migrations/20270131000001_solutions.sql, ADR-021): reads what the database
 * returns, and checks form input early so that mistakes are explained beside the field.
 */
import { CAPABILITY_ANSWER_VALUES, SOLUTION_STAGE_VALUES, type CapabilityAnswer, type SolutionStage } from "@platform/content-schema";
import { parseAssurance, parseClaims, type Assurance, type Claim } from "./assurance";
import { parseCommercial, parseOpenParts, parseTerms, type Commercial, type OpenPart, type Terms } from "./commercial";
import { parseListingState, type ListingState } from "./submission";
import { WEBSITE } from "./workspace";

export const STAGE_LABELS: Record<SolutionStage, string> = {
  concept: "Concept: an idea or design, nothing built yet",
  prototype: "Prototype: built, not yet used by a customer",
  pilot: "Pilot: being tried with one or a few customers",
  commercially_available: "Commercially available: can be ordered, made to order or in small numbers",
  production: "Production: made in series and delivered",
  discontinued: "Discontinued: no longer sold",
};

export const ANSWER_LABELS: Record<CapabilityAnswer, string> = {
  stated: "We describe it here",
  not_disclosed: "We do not disclose this",
  not_applicable: "It does not apply",
};

export const BASIS_LABELS = { measured: "Measured", target: "Target, not measured" } as const;
export type Basis = keyof typeof BASIS_LABELS;

/** What marketplace.solution_gaps() can return, and the page of the editor where it is fixed. */
export const GAPS: Record<string, { label: string; page: "" | "capabilities" | "images" }> = {
  summary: { label: "a summary", page: "" },
  description: { label: "a description", page: "" },
  stage: { label: "the development stage", page: "" },
  problem: { label: "the problem it solves", page: "" },
  how_it_solves: { label: "how it solves the problem", page: "" },
  limitations: { label: "known limitations", page: "" },
  industry: { label: "at least one industry", page: "" },
  problem_type: { label: "at least one kind of problem", page: "" },
  robot_type: { label: "the type of robot", page: "" },
  capabilities: { label: "an answer for every capability topic", page: "capabilities" },
  image: { label: "an image", page: "images" },
  product_version: { label: "the product version, because you state something about standards or cybersecurity", page: "" },
};

export type TermKind = "industry" | "problem" | "robot_type" | "capability" | "measure" | "security";

/** The text fields, in the order of the form. Names and limits are those of update_solution(). */
export const DETAIL_FIELDS = [
  { name: "name", kind: "line", max: 120, group: "about", label: "Name" },
  { name: "summary", kind: "line", max: 300, group: "about", label: "Summary", hint: "One sentence a buyer understands. Up to 300 characters." },
  { name: "description", kind: "text", max: 4000, group: "about", label: "Description", hint: "Plain text, up to 4,000 characters." },
  { name: "product_version", kind: "line", max: 60, group: "about", label: "Product version", hint: "The version all of this describes." },
  { name: "made_by", kind: "line", max: 200, group: "about", label: "Made by", hint: "Only if another company makes it." },
  { name: "website_url", kind: "url", max: 300, group: "about", label: "Product website", hint: "Starts with https://" },
  { name: "documentation_url", kind: "url", max: 300, group: "about", label: "Documentation", hint: "Starts with https://" },
  { name: "video_url", kind: "url", max: 300, group: "about", label: "Demonstration video", hint: "A link that starts with https://. We link to it and do not embed it." },
  { name: "problem", kind: "text", max: 2000, group: "problem", label: "The problem", hint: "What goes wrong, or costs too much, without it?" },
  { name: "current_process", kind: "text", max: 2000, group: "problem", label: "How it is done today", hint: "The present way of working, or the alternatives." },
  { name: "how_it_solves", kind: "text", max: 2000, group: "problem", label: "How the solution works" },
  { name: "applications", kind: "text", max: 1000, group: "problem", label: "Applications", hint: "Specific tasks it is meant for." },
  { name: "business_value", kind: "text", max: 2000, group: "problem", label: "Expected value for the customer", hint: "Say what a number is based on, or leave the number out." },
  { name: "limitations", kind: "text", max: 2000, group: "problem", label: "Known limitations", hint: "What it cannot do, and where it should not be used." },
] as const satisfies readonly {
  name: string;
  kind: "line" | "text" | "url";
  max: number;
  group: "about" | "problem";
  label: string;
  hint?: string;
}[];
export type DetailField = (typeof DETAIL_FIELDS)[number]["name"];

export interface Term {
  code: string;
  kind: TermKind;
  name: string;
  hint: string;
  unit: string;
}

export interface Capability {
  topic: string;
  name: string;
  answer: CapabilityAnswer;
  detail: string;
}

export interface Specification {
  /** Empty when the company named it. */
  measure: string;
  name: string;
  value: number;
  unit: string;
  conditions: string;
  basis: Basis;
}

export interface SolutionImage {
  id: string;
  path: string;
  alt: string;
  main: boolean;
}

export interface SolutionDocument {
  /** Empty text means that the company has not provided it. */
  texts: Record<DetailField, string>;
  stage: SolutionStage | null;
  terms: Pick<Term, "code" | "kind" | "name">[];
  capabilities: Capability[];
  specifications: Specification[];
  images: SolutionImage[];
  /** About standards, laws and cybersecurity. Null in a copy from before we asked. */
  claims: Claim[] | null;
  /** Warranty, support and sales, and how open the design is. Null in a copy from before we asked. */
  commercialTerms: Terms | null;
  openness: OpenPart[] | null;
}

export interface SolutionWorkspace {
  id: string;
  companyId: string;
  revision: number;
  canDelete: boolean;
  canSubmit: boolean;
  gaps: string[];
  listing: ListingState;
  options: Term[];
  document: SolutionDocument;
  /** The labels of the statements in the draft, and of those the company makes about itself. */
  assurance: Assurance;
  /** Price, delivery and output. Not part of the draft: a change is public at once if it is published. */
  commercial: Commercial;
}

export interface SolutionRow {
  id: string;
  name: string;
  stage: SolutionStage | null;
  gaps: number;
  submitted: boolean;
  published: boolean;
  /** We asked for changes or removed the listing, and no later version has been accepted. */
  answer: boolean;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);
export const stageOf = (v: unknown): SolutionStage | null => SOLUTION_STAGE_VALUES.find((s) => s === v) ?? null;
const answerOf = (v: unknown): CapabilityAnswer | undefined => CAPABILITY_ANSWER_VALUES.find((a) => a === v);
const KINDS: readonly TermKind[] = ["industry", "problem", "robot_type", "capability", "measure", "security"];
const kindOf = (v: unknown): TermKind | undefined => KINDS.find((k) => k === v);

/** The payload of company_solutions(), or null when it is not what we expect. */
export function parseSolutionList(data: unknown): SolutionRow[] | null {
  if (!Array.isArray(data)) return null;
  return rows(data)
    .filter((s) => typeof s.id === "string" && typeof s.name === "string")
    .map((s) => ({
      id: str(s.id),
      name: str(s.name),
      stage: stageOf(s.stage),
      gaps: typeof s.gaps === "number" ? s.gaps : 0,
      submitted: s.submitted === true,
      published: s.published === true,
      answer: s.answer === true,
    }));
}

/** marketplace.solution_document(), formats 1 to 3. A later format is not guessed at. */
export function parseSolutionDocument(data: unknown): SolutionDocument | null {
  if (!isRecord(data) || typeof data.name !== "string") return null;
  const { format } = data;
  if (format !== 1 && format !== 2 && format !== 3) return null;
  return {
    texts: Object.fromEntries(DETAIL_FIELDS.map((f) => [f.name, str(data[f.name])])) as Record<DetailField, string>,
    stage: stageOf(data.stage),
    terms: rows(data.terms).flatMap((t) => {
      const kind = kindOf(t.kind);
      return kind ? [{ code: str(t.code), kind, name: str(t.name) }] : [];
    }),
    capabilities: rows(data.capabilities).flatMap((c) => {
      const answer = answerOf(c.answer);
      return answer ? [{ topic: str(c.topic), name: str(c.name), answer, detail: str(c.detail) }] : [];
    }),
    specifications: rows(data.specifications).flatMap((s) =>
      typeof s.value === "number" && (s.basis === "measured" || s.basis === "target")
        ? [{ measure: str(s.measure), name: str(s.name), value: s.value, unit: str(s.unit), conditions: str(s.conditions), basis: s.basis as Basis }]
        : [],
    ),
    images: rows(data.images).map((i) => ({ id: str(i.id), path: str(i.path), alt: str(i.alt), main: i.main === true })),
    claims: format >= 2 ? parseClaims(data.claims) : null,
    commercialTerms: format === 3 ? parseTerms(data) : null,
    openness: format === 3 ? parseOpenParts(data.openness) : null,
  };
}

/** The payload of solution_workspace(), or null when it is not what we expect. */
export function parseSolutionWorkspace(data: unknown): SolutionWorkspace | null {
  if (!isRecord(data) || typeof data.id !== "string" || typeof data.company_id !== "string") return null;
  const document = parseSolutionDocument(data.document);
  const listing = parseListingState(data.listing);
  if (!document || !listing || typeof data.revision !== "number") return null;
  return {
    id: data.id,
    companyId: data.company_id,
    revision: data.revision,
    canDelete: data.can_delete === true,
    canSubmit: data.can_submit === true,
    listing,
    gaps: Array.isArray(data.gaps) ? data.gaps.filter((g): g is string => typeof g === "string") : [],
    options: rows(data.options).flatMap((t) => {
      const kind = kindOf(t.kind);
      return kind ? [{ code: str(t.code), kind, name: str(t.name), hint: str(t.hint), unit: str(t.unit) }] : [];
    }),
    document,
    assurance: parseAssurance(data.assurance),
    commercial: parseCommercial(data.commercial),
  };
}

/** A number as people write it: 1,250.5 */
export function formatValue(value: number, unit: string): string {
  const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 6 }).format(value);
  return unit ? `${number} ${unit}` : number;
}

// ---------------------------------------------------------------------------
// Form input. Field names are the keys of the errors and the IDs of the inputs.
// ---------------------------------------------------------------------------
type Read = (name: string) => unknown;
type Errors = Record<string, string>;
export type Parsed<T> = { ok: true; value: T } | { ok: false; fieldErrors: Errors };

const line = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const block = (v: unknown): string => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");
const result = <T>(value: T, errors: Errors): Parsed<T> =>
  Object.keys(errors).length > 0 ? { ok: false, fieldErrors: errors } : { ok: true, value };

export function parseDetails(read: Read): Parsed<Record<DetailField | "stage", string>> {
  const errors: Errors = {};
  const value = { stage: line(read("stage")) } as Record<DetailField | "stage", string>;
  for (const f of DETAIL_FIELDS) {
    const text = f.kind === "text" ? block(read(f.name)) : line(read(f.name));
    value[f.name] = text;
    if (text.length > f.max) errors[f.name] = `${f.label}: use ${f.max.toLocaleString("en-GB")} characters or fewer`;
    else if (f.kind === "url" && text && !WEBSITE.test(text)) errors[f.name] = `${f.label}: enter an address that starts with https://`;
  }
  if (value.name.length < 2) errors.name = "Enter the name of the solution, 2 to 120 characters";
  return result(value, errors);
}

export type CapabilityInput = Record<string, { answer: CapabilityAnswer; detail: string }>;

/** Refuses combinations that would drop something the person typed. */
export function parseCapabilities(read: Read, topics: readonly string[]): Parsed<CapabilityInput> {
  const errors: Errors = {};
  const value: CapabilityInput = {};
  for (const topic of topics) {
    const answer = answerOf(read(`answer_${topic}`));
    const detail = block(read(`detail_${topic}`));
    if (detail.length > 1000) errors[`detail_${topic}`] = "Use 1,000 characters or fewer";
    else if (!answer) {
      if (detail) errors[`answer_${topic}`] = "Choose an answer, or remove the text";
    } else if (answer === "not_disclosed" && detail) errors[`detail_${topic}`] = "Remove the text, or choose “We describe it here”";
    else if (answer === "stated" && !detail) errors[`detail_${topic}`] = "Describe what it can do";
    else if (answer === "not_applicable" && !detail) errors[`detail_${topic}`] = "Say why it does not apply";
    if (answer) value[topic] = { answer, detail };
  }
  return result(value, errors);
}

export const MAX_SPECIFICATIONS = 40;
export type SpecificationInput = Record<"measure" | "name" | "unit" | "value" | "conditions" | "basis", string>;

/** Rows without anything typed are left out, so clearing a row removes it. */
export function parseSpecifications(read: Read, count: number): Parsed<SpecificationInput[]> {
  const errors: Errors = {};
  const value: SpecificationInput[] = [];
  for (let i = 0; i < Math.min(count, MAX_SPECIFICATIONS); i++) {
    const row: SpecificationInput = {
      measure: line(read(`measure_${i}`)),
      name: line(read(`name_${i}`)),
      unit: line(read(`unit_${i}`)),
      value: line(read(`value_${i}`)),
      conditions: line(read(`conditions_${i}`)),
      basis: line(read(`basis_${i}`)),
    };
    if (Object.values(row).every((v) => !v)) continue;
    const n = `Specification ${i + 1}`;
    if (row.measure && (row.name || row.unit))
      errors[`name_${i}`] = `${n}: leave name and unit empty when you choose a measure from the list`;
    else if (!row.measure && !row.name) errors[`measure_${i}`] = `${n}: choose a measure, or give it a name`;
    else if (row.name.length > 80) errors[`name_${i}`] = `${n}: use 80 characters or fewer for the name`;
    else if (row.unit.length > 20) errors[`unit_${i}`] = `${n}: use 20 characters or fewer for the unit`;
    if (!/^-?\d{1,9}(\.\d{1,6})?$/.test(row.value)) errors[`value_${i}`] = `${n}: enter a number, such as 12.5`;
    if (row.conditions.length > 200) errors[`conditions_${i}`] = `${n}: use 200 characters or fewer for the conditions`;
    if (row.basis !== "measured" && row.basis !== "target") errors[`basis_${i}`] = `${n}: say whether it was measured or is a target`;
    value.push(row);
  }
  return result(value, errors);
}

export function parseImageText(read: Read): Parsed<string> {
  const errors: Errors = {};
  const alt = line(read("alt"));
  if (alt.length < 10 || alt.length > 300) errors.alt = "Describe the image in 10 to 300 characters";
  if (read("rights") !== "yes") errors.rights = "Confirm that you may publish the image";
  return result(alt, errors);
}
