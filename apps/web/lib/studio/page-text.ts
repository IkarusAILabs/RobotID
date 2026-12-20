/*
 * Turns a maker's web page (HTML) into the plain text stored as a source snapshot, so the
 * Studio import can check quotes without the editor pasting the page. Scripts, styles and
 * other non-visible parts are dropped; block elements become line breaks; entities are
 * decoded; every kind of space (including non-breaking) becomes a plain space, as the
 * database normalises it.
 */

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  plusmn: "±",
  deg: "°",
  times: "×",
  middot: "·",
  copy: "©",
  reg: "®",
  trade: "™",
  micro: "µ",
  sup2: "²",
  sup3: "³",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z][a-z0-9]*);/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const code =
        body[1] === "x" || body[1] === "X"
          ? parseInt(body.slice(2), 16)
          : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : whole;
    }
    return NAMED[body.toLowerCase()] ?? whole;
  });
}

const HIDDEN = /<(script|style|noscript|template|svg|head|iframe|object)\b[\s\S]*?<\/\1\s*>/gi;
const BLOCK =
  /<\/?(p|div|br|li|ul|ol|tr|td|th|table|thead|tbody|section|article|header|footer|nav|aside|main|h[1-6]|dt|dd|dl|figure|figcaption|blockquote|pre|form|label|button|option)\b[^>]*>/gi;

export function htmlToText(html: string): string {
  const text = decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(HIDDEN, " ")
      .replace(BLOCK, "\n")
      .replace(/<[^>]+>/g, ""),
  );
  return text
    .replace(/[  -​  　﻿]/g, " ")
    .replace(/[ \t\r\f\v]+/g, " ")
    .replace(/ *\n[\n ]*/g, "\n")
    .trim();
}

/** The page's <title>, as plain text, or "" when it has none. */
export function pageTitle(html: string): string {
  const m = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html);
  return m ? htmlToText(m[1]!).replace(/\s+/g, " ").slice(0, 300) : "";
}

/** Whitespace-insensitive check, the same as the database's quote check. */
export function normaliseForQuote(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** The quotes that are not word for word in the text. */
export function missingQuotes(text: string, quotes: readonly string[]): string[] {
  const haystack = normaliseForQuote(text);
  return quotes.filter((q) => !haystack.includes(normaliseForQuote(q)));
}
