/**
 * The licence text from the form, exactly as it was sent. The record is checked against the hash
 * of the licence file, so a space or line break at either end matters and must never be trimmed.
 * Browsers send line breaks as CRLF; the stored text uses LF. Text that is only space counts as none.
 */
export function licenceTextFromForm(value: unknown): string {
  if (typeof value !== "string" || value.trim() === "") return "";
  return value.replace(/\r\n/g, "\n");
}
