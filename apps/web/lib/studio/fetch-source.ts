import "server-only";
import { brand } from "@platform/ui";
import { htmlToText, pageTitle } from "./page-text";

/*
 * Copies a maker's page for the Studio import. Only called with the fixed addresses of the
 * prepared profiles (never an address an editor types), over https, with a time and size
 * limit, and only if any redirect stays on the same site.
 */

const MAX_BYTES = 3_000_000;
const TIMEOUT_MS = 15_000;

export type SourceCopy = { ok: true; text: string; title: string } | { ok: false; reason: string };

const site = (host: string) => host.toLowerCase().replace(/^www\./, "");

export async function copySourcePage(url: string): Promise<SourceCopy> {
  let start: URL;
  try {
    start = new URL(url);
  } catch {
    return { ok: false, reason: "the address is not valid" };
  }
  if (start.protocol !== "https:") return { ok: false, reason: "the address is not https" };
  let response: Response;
  try {
    response = await fetch(start, {
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "User-Agent": `Mozilla/5.0 (compatible; ${brand.productName.replace(/[^\w.-]/g, "")}-Studio/1.0; copies a page an editor is reviewing)`,
        Accept: "text/html,application/xhtml+xml",
      },
    });
  } catch {
    return { ok: false, reason: "the site did not answer in time" };
  }
  if (site(new URL(response.url || start.href).hostname) !== site(start.hostname)) {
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
