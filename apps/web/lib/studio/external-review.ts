import type { FieldErrors } from "../auth/form-state";

/** The form for a signed external review (STU-14), used for profiles and for concepts. */
export function checkExternalReview(read: (name: string) => string) {
  const fields = {
    name: read("name"),
    role: read("role"),
    scope: read("scope"),
    reviewed_on: read("reviewed_on"),
    document: read("document"),
    decision: read("decision"),
    notes: read("notes"),
  };
  const errors: FieldErrors = {};
  const between = (v: string, min: number, max: number) => v.length >= min && v.length <= max;
  if (!between(fields.name, 2, 200)) errors["external-name"] = "Give the reviewer's name, in 2 to 200 characters.";
  if (!between(fields.role, 2, 200)) errors["external-role"] = "Give their role, in 2 to 200 characters.";
  if (!between(fields.scope, 10, 1000)) errors["external-scope"] = "Say what they reviewed, in 10 to 1,000 characters.";
  const day = new Date(`${fields.reviewed_on}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(fields.reviewed_on) ||
    Number.isNaN(day.getTime()) ||
    day.toISOString().slice(0, 10) !== fields.reviewed_on ||
    day.getTime() > Date.now()
  ) {
    errors["external-date"] = "Give the date on the signed review. It cannot be in the future.";
  }
  if (!between(fields.document, 3, 300)) errors["external-document"] = "Say where the signed review is kept, in 3 to 300 characters.";
  if (!["pass", "fail"].includes(fields.decision)) errors["external-decision"] = "Choose the result.";
  if (fields.notes.length > 2000) errors["external-notes"] = "Use at most 2,000 characters.";
  else if (fields.decision === "fail" && !fields.notes) errors["external-notes"] = "Say what the reviewer found.";
  if (read("signed") !== "yes") errors["external-signed"] = "Confirm that you have the signed review.";
  return { fields, errors };
}
