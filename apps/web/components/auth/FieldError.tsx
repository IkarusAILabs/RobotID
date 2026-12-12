/** Inline field error: glyph + text, announced with an "Error:" prefix. */
export function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} className="text-error text-sm mb-1">
      <span aria-hidden="true">✕ </span>
      <span className="sr-only">Error: </span>
      {message}
    </p>
  );
}

/** Turns `{ field: message }` into error-summary links to `#<prefix><field>`. */
export function summaryItems(
  fieldErrors: Record<string, string | undefined> | undefined,
  order: readonly string[],
  idPrefix = "",
): { href: string; message: string }[] {
  if (!fieldErrors) return [];
  const out: { href: string; message: string }[] = [];
  for (const name of order) {
    const message = fieldErrors[name];
    if (message) out.push({ href: `#${idPrefix}${name}`, message });
  }
  return out;
}
