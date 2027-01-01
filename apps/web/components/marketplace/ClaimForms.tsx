import { STANCES, MAX_DOCUMENTS_PER_CLAIM, type Claim, type Framework, type StoredDocument } from "../../lib/marketplace/assurance";
import { StudioForm } from "../studio/StudioForm";
import { CheckboxField, SelectField, TextArea, TextField } from "../studio/fields";
import { secondaryButton } from "../ui-classes";
import { ConfirmAction } from "./ConfirmAction";
import { attachEvidence, removeStatement, saveStatement } from "../../app/workspace/[company]/evidence/actions";

/** Where a statement belongs: a solution, or the company itself. Every form sends it. */
export interface ClaimOwner {
  company: string;
  /** Null for a statement about the company. */
  solution: string | null;
  revision: number;
  page: "standards" | "security" | "evidence";
}

export function OwnerFields({ owner }: { owner: ClaimOwner }) {
  return (
    <>
      <input type="hidden" name="company" value={owner.company} />
      {owner.solution ? <input type="hidden" name="solution" value={owner.solution} /> : null}
      <input type="hidden" name="revision" value={owner.revision} />
      <input type="hidden" name="page" value={owner.page} />
    </>
  );
}

const STANCE_OPTIONS = Object.entries(STANCES).map(([value, s]) => ({ value, label: s.label }));
const stanceOf = (c: Claim): string => (c.answer === "declared" ? c.basis : c.answer);

/** Adds a statement, or changes one. What it is about cannot change. */
export function StatementForm({ owner, claim, frameworks }: { owner: ClaimOwner; claim?: Claim; frameworks: readonly Framework[] }) {
  // Several of these forms are on one page.
  const id = (field: string) => (claim ? `${field}-${claim.id}` : field);
  return (
    <StudioForm
      action={saveStatement}
      submitLabel={claim ? "Save the change" : "Add the statement"}
      submitClassName={secondaryButton}
      testId={claim ? "change-statement" : "add-statement"}
    >
      <OwnerFields owner={owner} />
      {claim ? (
        <input type="hidden" name="claim" value={claim.id} />
      ) : (
        <>
          <SelectField
            id="framework"
            name="framework"
            label="Standard, law or marking"
            hint="Choose only what concerns this. Nobody expects all of them, and most do not apply to most robots."
            options={frameworks.map((f) => ({ value: f.code, label: f.title === f.name ? f.name : `${f.name}: ${f.title}` }))}
            placeholder="Not on the list"
          />
          <TextField id="name" name="name" label="Or name one that is not on the list" hint="Its number and name, up to 120 characters." />
        </>
      )}
      <SelectField
        id={id("stance")}
        name="stance"
        label="What you state"
        options={STANCE_OPTIONS}
        placeholder="Choose one"
        defaultValue={claim ? stanceOf(claim) : undefined}
      />
      <TextField
        id={id("edition")}
        name="edition"
        label="Edition, part or level"
        hint="Such as “2025”, or “Part 1, SIL 2”. Up to 60 characters."
        defaultValue={claim?.edition}
      />
      <TextArea
        id={id("detail")}
        name="detail"
        label="Why it matters here and what is covered, or why it does not apply"
        hint="Up to 1,000 characters. Do not write that it is certified unless a certificate says so."
        rows={3}
        defaultValue={claim?.detail}
      />
    </StudioForm>
  );
}

export function RemoveStatement({ owner, claim }: { owner: ClaimOwner; claim: Claim }) {
  return (
    <ConfirmAction
      action={removeStatement}
      title="Remove this statement?"
      body="It is removed from your draft. What is published keeps it until you publish again or withdraw the listing. Its documents stay."
      confirmLabel="Yes, remove it"
      submitLabel={`Remove ${claim.name}`}
    >
      <OwnerFields owner={owner} />
      <input type="hidden" name="claim" value={claim.id} />
    </ConfirmAction>
  );
}

/** Chooses the documents that support a statement. */
export function AttachForm({ owner, claim, documents }: { owner: ClaimOwner; claim: Claim; documents: readonly StoredDocument[] }) {
  const available = documents.filter((d) => !d.withdrawnAt);
  if (claim.answer !== "declared") return null;
  if (available.length === 0) return <p className="text-sm">To support this with a document, add one on the page Evidence first.</p>;
  return (
    <details>
      <summary className="cursor-pointer py-2">Choose documents for {claim.name}</summary>
      <StudioForm action={attachEvidence} submitLabel="Save the documents" submitClassName={secondaryButton} testId="attach-evidence">
        <OwnerFields owner={owner} />
        <input type="hidden" name="claim" value={claim.id} />
        <fieldset id={`documents-${claim.id}`} tabIndex={-1}>
          <legend className="mb-2">
            Up to {MAX_DOCUMENTS_PER_CLAIM}. Choose only documents that are about exactly this statement.
          </legend>
          {available.map((d) => (
            <CheckboxField
              key={d.id}
              id={`document-${claim.id}-${d.id}`}
              name="documents"
              value={d.id}
              label={`${d.title}, ${d.issuer}${d.expired ? " (expired)" : ""}`}
              defaultChecked={claim.documents.some((x) => x.id === d.id)}
            />
          ))}
        </fieldset>
      </StudioForm>
    </details>
  );
}
