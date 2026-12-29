import "server-only";
import { brand } from "@platform/ui";
import { htmlToText, pageTitle } from "./page-text";

/*
 * Copies a page for the Studio imports, over https, with a time and size limit, and only if any
 * redirect stays on the same site. The profile import calls it with fixed addresses only. The
 * concept import takes addresses from a file, so it passes `mayVisit`: a fixed list of publishers
 * that is checked before the first request and before following each redirect.
 */

const MAX_BYTES = 3_000_000;
const TIMEOUT_MS = 15_000;

export type SourceCopy = { ok: true; text: string; title: string } | { ok: false; reason: string };

const site = (host: string) => host.toLowerCase().replace(/^www\./, "");

const HEADERS = {
  "User-Agent": `Mozilla/5.0 (compatible; ${brand.productName.replace(/[^\w.-]/g, "")}-Studio/1.0; copies a page an editor is reviewing)`,
  Accept: "text/html,application/xhtml+xml",
};
const MAX_REDIRECTS = 5;

/** Follows redirects one by one, so that no address outside the list is ever requested. */
async function visit(start: URL, mayVisit: (url: URL) => boolean, signal: AbortSignal): Promise<{ response: Response; url: URL } | null> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!mayVisit(url)) return null;
    const response = await fetch(url, { redirect: "manual", cache: "no-store", signal, headers: HEADERS });
    const next = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null;
    if (!next) return { response, url };
    url = new URL(next, url);
  }
  return null;
}

export async function copySourcePage(url: string, mayVisit?: (url: URL) => boolean): Promise<SourceCopy> {
  let start: URL;
  try {
    start = new URL(url);
  } catch {
    return { ok: false, reason: "the address is not valid" };
  }
  if (start.protocol !== "https:") return { ok: false, reason: "the address is not https" };
  let response: Response;
  let end: URL;
  try {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    if (mayVisit) {
      const visited = await visit(start, mayVisit, signal);
      if (!visited) return { ok: false, reason: "the page moved to another site" };
      ({ response, url: end } = visited);
    } else {
      response = await fetch(start, { redirect: "follow", cache: "no-store", signal, headers: HEADERS });
      end = new URL(response.url || start.href);
    }
  } catch {
    return { ok: false, reason: "the site did not answer in time" };
  }
  if (!mayVisit && site(end.hostname) !== site(start.hostname)) {
    return { ok: false, reason: "the page moved to another site" };
  }
  if (!response.ok)
    return { ok: false, reason: `the site refused the copy (HTTP ${response.status})` };
  if (!(response.headers.get("content-type") ?? "").includes("html")) {
    return { ok: false, reason: "the address is not a web page" };
  }
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES) return { ok: false, reason: "the page is too large" };
  const body = await response.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return { ok: false, reason: "the page is too large" };
  const html = new TextDecoder("utf-8").decode(body);
  const text = htmlToText(html);
  if (text.length < 20)
    return { ok: false, reason: "the page has no readable text (it may need a browser)" };
  return { ok: true, text: text.slice(0, 200_000), title: pageTitle(html) };
}
