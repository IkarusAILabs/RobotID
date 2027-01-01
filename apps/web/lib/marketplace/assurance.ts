/**
 * What companies state about standards, laws and cybersecurity, the documents they give for it, and
 * how far we have checked those (supabase/migrations/20270203000001_marketplace_assurance.sql,
 * ADR-020, ADR-025). The database works out every label. Nothing here may raise one or add them up.
 */

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (v: unknown): number => (typeof v === "number" ? v : 0);
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);
const has = (list: Record<string, unknown>, v: unknown): v is string => typeof v === "string" && Object.hasOwn(list, v);

/** The labels beside a statement or a document, and what each means. */
export const LABELS: Record<string, { name: string; means: string }> = {
  supplier_declared: {
    name: "Supplier-declared",
    means: "The company says so. We have no document for it, and we have not checked it.",
  },
  document_supplied: {
    name: "Document supplied",
    means: "The company has given us a document. We have not confirmed it: either nobody has reviewed it yet, or the reviewer did not accept it.",
  },
  document_verified: {
    name: "Document verified",
    means:
      "One of our reviewers read the document and confirmed that it is what it says, complete, in date, and covers what the company states. We did not test the product.",
  },
  independently_assessed: {
    name: "Independently assessed",
    means:
      "Two of our reviewers confirmed the document, that a body independent of the company issued it, and that it names this product and version, or this company. That body assessed it. We did not.",
  },
  not_disclosed: { name: "Not disclosed", means: "The company chose not to say. That is neither good nor bad news. Ask the company." },
  not_applicable: { name: "Not applicable", means: "The company says that this does not apply, and why. We have not checked that." },
  expired: { name: "Expired", means: "There was a document for this, and it is out of date." },
  review_required: {
    name: "Needs review",
    means: "We checked this more than a year ago, or the standard or law has been replaced. Do not rely on the earlier check.",
  },
  withdrawn: { name: "Withdrawn", means: "The company has taken this document back. It no longer supports the statement." },
};

/** An unknown label must never look like a good one. */
export const labelOf = (label: string | undefined): { name: string; means: string } =>
  (has(LABELS, label) ? LABELS[label] : undefined) ?? LABELS.review_required!;

export const DOCUMENT_TYPES: Record<string, string> = {
  declaration: "Declaration by the company",
  certificate: "Certificate",
  test_report: "Test report",
  assessment: "Assessment report",
  procedure: "Policy or procedure",
  sbom: "List of software components",
  other: "Something else",
};

/** What a company can say about a standard or law: one choice in the form, two columns in the database. */
export const STANCES: Record<string, { label: string; answer: string; basis: string }> = {
  followed: { label: "We followed it, without a formal declaration", answer: "declared", basis: "followed" },
  self_declared: { label: "We have declared ourselves that we meet it", answer: "declared", basis: "self_declared" },
  third_party: { label: "Another organisation has assessed us or the product against it", answer: "declared", basis: "third_party" },
  not_applicable: { label: "It does not apply", answer: "not_applicable", basis: "" },
  not_disclosed: { label: "We do not disclose this", answer: "not_disclosed", basis: "" },
};

/** The same, as a reader sees it. */
export const BASIS_TEXT: Record<string, string> = {
  followed: "The company says that it followed this, without a formal declaration.",
  self_declared: "The company says that it has declared this itself.",
  third_party: "The company says that another organisation has assessed this.",
};

export const CONTROLS: Record<string, string> = {
  implemented: "In place",
  partially_implemented: "Partly in place",
  not_implemented: "Not in place",
  not_applicable: "It does not apply",
  not_disclosed: "We do not disclose this",
};

export interface EvidenceDocument {
  id: string;
  type: string;
  title: string;
  issuer: string;
  reference: string;
  scope: string;
  issuedOn: string;
  expiresOn: string;
}

export interface Claim {
  id: string;
  subject: "framework" | "security";
  /** Empty when the company named it. */
  code: string;
  name: string;
  title: string;
  answer: "declared" | "not_disclosed" | "not_applicable";
  basis: string;
  control: string;
  edition: string;
  detail: string;
  documents: EvidenceDocument[];
}

const parseDocument = (d: Record<string, unknown>): EvidenceDocument => ({
  id: str(d.id),
  type: str(d.type),
  title: str(d.title),
  issuer: str(d.issuer),
  reference: str(d.reference),
  scope: str(d.scope),
  issuedOn: str(d.issued_on),
  expiresOn: str(d.expires_on),
});

/** The "claims" of a solution or a company. */
export function parseClaims(data: unknown): Claim[] {
  return rows(data).flatMap((c) => {
    const { subject, answer } = c;
    if (subject !== "framework" && subject !== "security") return [];
    if (answer !== "declared" && answer !== "not_disclosed" && answer !== "not_applicable") return [];
    return [
      {
        id: str(c.id),
        subject,
        code: str(c.code),
        name: str(c.name),
        title: str(c.title),
        answer,
        basis: str(c.basis),
        control: str(c.control),
        edition: str(c.edition),
        detail: str(c.detail),
        documents: rows(c.documents).map(parseDocument),
      },
    ];
  });
}

export interface ClaimStatus {
  label: string;
  /** What took the place of the standard or law, if anything has. */
  replacedBy: string;
  documents: ReadonlyMap<string, { label: string; reviewedAt: string }>;
}
/** By the ID of the statement. */
export type Assurance = ReadonlyMap<string, ClaimStatus>;

/** marketplace.assurance(). A statement that is not in it is shown as needing review. */
export function parseAssurance(data: unknown): Assurance {
  return new Map(
    rows(data).map((a) => [
      str(a.claim),
      {
        label: str(a.label),
        replacedBy: str(a.replaced_by),
        documents: new Map(rows(a.documents).map((d) => [str(d.id), { label: str(d.label), reviewedAt: str(d.reviewed_at) }])),
      },
    ]),
  );
}

export interface Framework {
  code: string;
  kind: string;
  name: string;
  title: string;
  about: string;
  appliesTo: string;
  edition: string;
  url: string;
  checkedOn: string;
  replacedOn: string;
  replacedBy: string;
}

/** The payload of marketplace_frameworks(), or null when it is not what we expect. */
export function parseFrameworks(data: unknown): Framework[] | null {
  if (!Array.isArray(data)) return null;
  return rows(data)
    .filter((f) => typeof f.code === "string" && typeof f.name === "string")
    .map((f) => ({
      code: str(f.code),
      kind: str(f.kind),
      name: str(f.name),
      title: str(f.title),
      about: str(f.about),
      appliesTo: str(f.applies_to),
      edition: str(f.edition),
      url: str(f.url),
      checkedOn: str(f.checked_on),
      replacedOn: str(f.replaced_on),
      replacedBy: str(f.replaced_by),
    }));
}

/** A document in the company's own list. */
export interface StoredDocument extends EvidenceDocument {
  expired: boolean;
  uploadedAt: string;
  withdrawnAt: string;
  fileType: string;
  fileSize: number;
  /** How many statements of the drafts it supports. */
  used: number;
  /** A copy that is waiting or published names it. */
  published: boolean;
  canWithdraw: boolean;
}

/** What one of our reviewers found, as the company reads it. */
export interface EvidenceAnswer {
  solution: string;
  document: string;
  about: string;
  opinion: string;
  level: string;
  note: string;
  at: string;
}

export interface CompanyAssurance {
  revision: number;
  /** Whether the person may change what the company states about itself. */
  canEdit: boolean;
  claims: Claim[];
  assurance: Assurance;
  frameworks: Framework[];
  documents: StoredDocument[];
  answers: EvidenceAnswer[];
}

/** The payload of company_assurance(), or null when it is not what we expect. */
export function parseCompanyAssurance(data: unknown): CompanyAssurance | null {
  if (!isRecord(data) || typeof data.revision !== "number" || !Array.isArray(data.documents)) return null;
  const frameworks = parseFrameworks(data.frameworks);
  if (!frameworks) return null;
  return {
    revision: data.revision,
    canEdit: data.can_edit === true,
    claims: parseClaims(data.claims),
    assurance: parseAssurance(data.assurance),
    frameworks,
    documents: rows(data.documents).map((d) => ({
      ...parseDocument(d),
      expired: d.expired === true,
      uploadedAt: str(d.uploaded_at),
      withdrawnAt: str(d.withdrawn_at),
      fileType: str(d.file_type),
      fileSize: num(d.file_size),
      used: num(d.used),
      published: d.published === true,
      canWithdraw: d.can_withdraw === true,
    })),
    answers: rows(data.answers).map((a) => ({
      solution: str(a.solution),
      document: str(a.document),
      about: str(a.about),
      opinion: str(a.opinion),
      level: str(a.level),
      note: str(a.note),
      at: str(a.at),
    })),
  };
}

// ---------------------------------------------------------------------------
// For reviewers
// ---------------------------------------------------------------------------
/** Why a document is in the reviewers' list, in the order of the page. */
export const REVIEW_STATES: Record<string, string> = {
  new: "Nobody has reviewed it",
  second: "A second reviewer has to agree",
  again: "Checked more than a year ago",
  expired: "Expired",
  expiring: "Expires within 30 days",
  refused: "Not accepted",
  done: "Reviewed and current",
};
/** Those of them that need nobody. They are listed so that a mistake can be put right. */
export const REVIEWED = ["refused", "done"];

export interface EvidenceRow {
  versionId: string;
  claimId: string;
  documentId: string;
  solution: string;
  company: string;
  aboutCompany: boolean;
  about: string;
  document: string;
  at: string;
  state: string;
  expiresOn: string;
  /** Somebody else has to do it: they supplied it, or gave the first of two opinions. */
  mine: boolean;
}

/** The payload of studio_evidence(), or null when it is not what we expect. */
export function parseEvidenceList(data: unknown): EvidenceRow[] | null {
  if (!Array.isArray(data)) return null;
  return rows(data)
    .filter((e) => typeof e.version_id === "string" && typeof e.claim_id === "string" && typeof e.document_id === "string")
    .map((e) => ({
      versionId: str(e.version_id),
      claimId: str(e.claim_id),
      documentId: str(e.document_id),
      solution: str(e.solution),
      company: str(e.company),
      aboutCompany: e.about_company === true,
      about: str(e.about),
      document: str(e.document),
      at: str(e.at),
      state: str(e.state),
      expiresOn: str(e.expires_on),
      mine: e.mine === true,
    }));
}

export const OPINIONS: Record<string, string> = {
  document_verified: "Document verified",
  independently_assessed: "Independently assessed",
  not_accepted: "Not accepted",
};

/** Document types that can be an independent assessment at all. The database refuses the others. */
export const INDEPENDENT_TYPES: readonly string[] = ["certificate", "test_report", "assessment"];

/** What a reviewer confirms. The first four for both opinions, the last two for an independent assessment. */
export const CHECKS: Record<string, { label: string; independent: boolean }> = {
  identity: { label: "It is the document it says it is, and comes from the issuer named above", independent: false },
  complete: { label: "It is complete and can be read", independent: false },
  dates: { label: "The dates above are the dates in it, and it has not expired", independent: false },
  scope: { label: "It covers what the company states, for the scope given above", independent: false },
  independent: { label: "The issuer is independent of the company and is able to assess this", independent: true },
  names_product: { label: "It names this product and version or, for a statement about the company, this company", independent: true },
};

export interface EvidenceItem {
  versionId: string;
  claim: Claim;
  aboutCompany: boolean;
  reviewHash: string;
  solution: string;
  productVersion: string;
  company: string;
  identity: { legalName: string; registrationNumber: string; countryCode: string };
  document: EvidenceDocument & { fileType: string; fileSize: number; fileHash: string; uploadedAt: string };
  label: string;
  /** "exact": of this statement, version and document. The others are about the same file for something else. */
  reviews: { opinion: string; level: string; note: string; at: string; mine: boolean; exact: boolean; detail: string }[];
  /** The reviewer supplied it, so somebody else has to review it. */
  own: boolean;
}

/** The payload of studio_evidence_item(), or null when it is not what we expect. */
export function parseEvidenceItem(data: unknown): EvidenceItem | null {
  if (!isRecord(data) || typeof data.version_id !== "string" || typeof data.review_hash !== "string") return null;
  const claim = parseClaims([data.claim])[0];
  const { document: d, identity: i, status } = data;
  if (!claim || !isRecord(d) || !isRecord(i) || !isRecord(status)) return null;
  return {
    versionId: data.version_id,
    claim,
    aboutCompany: data.about_company === true,
    reviewHash: data.review_hash,
    solution: str(data.solution),
    productVersion: str(data.product_version),
    company: str(data.company),
    identity: { legalName: str(i.legal_name), registrationNumber: str(i.registration_number), countryCode: str(i.country_code) },
    document: {
      ...parseDocument(d),
      fileType: str(d.file_type),
      fileSize: num(d.file_size),
      fileHash: str(d.file_hash),
      uploadedAt: str(d.uploaded_at),
    },
    label: str(status.label),
    reviews: rows(data.reviews).map((r) => ({
      opinion: str(r.opinion),
      level: str(r.level),
      note: str(r.note),
      at: str(r.at),
      mine: r.mine === true,
      exact: r.exact === true,
      detail: str(r.detail),
    })),
    own: data.own === true,
  };
}

// ---------------------------------------------------------------------------
// Form input. The keys of the errors are the names of the fields.
// ---------------------------------------------------------------------------
type Read = (name: string) => unknown;
type Errors = Record<string, string>;
export type Checked<T> = { ok: true; value: T } | { ok: false; fieldErrors: Errors };

const line = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const block = (v: unknown): string => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim() : "");
const result = <T>(value: T, errors: Errors): Checked<T> =>
  Object.keys(errors).length > 0 ? { ok: false, fieldErrors: errors } : { ok: true, value };

export type StatementInput = Record<"framework" | "name" | "answer" | "basis" | "edition" | "detail", string>;

/** A statement about a standard or law. `adding`: the form also asks which one. Refuses what it would have to drop. */
export function parseStatement(read: Read, adding: boolean): Checked<StatementInput> {
  const errors: Errors = {};
  const framework = adding ? line(read("framework")) : "";
  const name = adding ? line(read("name")) : "";
  const edition = line(read("edition"));
  const detail = block(read("detail"));
  const chosen = read("stance");
  const stance = has(STANCES, chosen) ? STANCES[chosen]! : null;
  if (adding) {
    if (!framework && !name) errors.framework = "Choose a standard or law, or name one that is not on the list";
    else if (framework && name) errors.name = "Leave this empty when you choose one from the list";
    else if (name && (name.length < 2 || name.length > 120)) errors.name = "Use 2 to 120 characters for the name";
  }
  if (!stance) errors.stance = "Choose what you state about it";
  else if (stance.answer !== "declared" && edition) errors.edition = "Remove the edition, or choose what you have done";
  if (edition.length > 60) errors.edition = "Use 60 characters or fewer for the edition";
  if (detail.length > 1000) errors.detail = "Use 1,000 characters or fewer";
  else if (stance?.answer === "not_disclosed" && detail) errors.detail = "Remove the text, or choose another answer";
  else if (stance?.answer === "declared" && !detail) errors.detail = "Say why it matters here, and what is covered";
  else if (stance?.answer === "not_applicable" && !detail) errors.detail = "Say why it does not apply";
  return result({ framework, name, answer: stance?.answer ?? "", basis: stance?.basis ?? "", edition, detail }, errors);
}

export type SecurityInput = Record<string, { answer: string; detail: string }>;

/** One answer for each topic, or none yet. */
export function parseSecurity(read: Read, topics: readonly string[]): Checked<SecurityInput> {
  const errors: Errors = {};
  const value: SecurityInput = {};
  for (const topic of topics) {
    const answer = read(`answer_${topic}`);
    const detail = block(read(`detail_${topic}`));
    const known = has(CONTROLS, answer);
    if (detail.length > 1000) errors[`detail_${topic}`] = "Use 1,000 characters or fewer";
    else if (!known) {
      if (detail) errors[`answer_${topic}`] = "Choose an answer, or remove the text";
    } else if (answer === "not_disclosed" && detail) errors[`detail_${topic}`] = "Remove the text, or choose another answer";
    else if (answer === "implemented" && !detail) errors[`detail_${topic}`] = "Say how it is done";
    else if (answer === "partially_implemented" && !detail) errors[`detail_${topic}`] = "Say what is done and what is missing";
    else if (answer === "not_applicable" && !detail) errors[`detail_${topic}`] = "Say why it does not apply";
    if (known) value[topic] = { answer, detail };
  }
  return result(value, errors);
}

export const MAX_EVIDENCE_BYTES = 8 * 1024 * 1024;
export const EVIDENCE_TOO_LARGE = "The file is over 8 MB. Choose a smaller one.";
export const EVIDENCE_CONTENT_TYPE = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg" } as const;
export type EvidenceKind = keyof typeof EVIDENCE_CONTENT_TYPE;

/** What the file is by its first bytes, whatever it is called. This is not a scan for malware. */
export function evidenceKind(b: Uint8Array): EvidenceKind | null {
  const starts = (...bytes: number[]) => b.length > bytes.length && bytes.every((x, i) => b[i] === x);
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "pdf";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  return starts(0xff, 0xd8, 0xff) ? "jpg" : null;
}

const isDay = (v: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

export type DocumentInput = Record<"type" | "title" | "issuer" | "reference" | "scope" | "issued_on" | "expires_on", string>;

export function parseDocumentInput(read: Read, today: string): Checked<DocumentInput> {
  const errors: Errors = {};
  const value: DocumentInput = {
    type: line(read("type")),
    title: line(read("title")),
    issuer: line(read("issuer")),
    reference: line(read("reference")),
    scope: block(read("scope")),
    issued_on: line(read("issued_on")),
    expires_on: line(read("expires_on")),
  };
  const between = (field: "title" | "issuer" | "scope", min: number, max: number, what: string) => {
    if (value[field].length < min || value[field].length > max) errors[field] = `${what}, in ${min} to ${max} characters`;
  };
  if (!has(DOCUMENT_TYPES, value.type)) errors.type = "Choose what kind of document it is";
  between("title", 3, 160, "Enter the title of the document");
  between("issuer", 2, 160, "Say who issued it");
  if (value.reference.length > 120) errors.reference = "Use 120 characters or fewer for the number";
  between("scope", 10, 600, "Say what it covers");
  if (!isDay(value.issued_on)) errors.issued_on = "Enter the day it was issued";
  else if (value.issued_on > today) errors.issued_on = "The day it was issued cannot be in the future";
  else if (value.issued_on < "1950-01-01") errors.issued_on = "Enter a day after 1950";
  if (value.expires_on && !isDay(value.expires_on)) errors.expires_on = "Enter a real day, or leave it empty";
  else if (value.expires_on && value.expires_on < value.issued_on) errors.expires_on = "It cannot expire before it was issued";
  if (read("rights") !== "yes") errors.rights = "Confirm that you may give us the document";
  return result(value, errors);
}

export const MAX_DOCUMENTS_PER_CLAIM = 5;

export interface ReviewInput {
  opinion: string;
  checks: string[];
  note: string;
}

export function parseReview(opinion: unknown, chosen: readonly unknown[], text: unknown): Checked<ReviewInput> {
  const errors: Errors = {};
  const note = block(text);
  const checks = [...new Set(chosen.filter((c): c is string => has(CHECKS, c)))];
  if (!has(OPINIONS, opinion)) errors.opinion = "Choose what you found";
  else if (opinion === "not_accepted") {
    if (!note) errors.note = "Tell the company what is wrong, in 10 to 1,000 characters";
  } else {
    const needed = Object.entries(CHECKS).filter(([, c]) => !c.independent || opinion === "independently_assessed");
    if (needed.some(([code]) => !checks.includes(code)))
      errors.checks =
        opinion === "independently_assessed"
          ? "Confirm all six, or choose another answer"
          : "Confirm the first four, or choose “Not accepted”";
  }
  if (note && (note.length < 10 || note.length > 1000)) errors.note = "Use 10 to 1,000 characters for the message, or leave it empty";
  return result({ opinion: typeof opinion === "string" ? opinion : "", checks, note }, errors);
}

export const formatSize = (bytes: number): string =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
