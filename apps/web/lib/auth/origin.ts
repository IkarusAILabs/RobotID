/**
 * The site origin used to build the magic-link redirect (`<origin>/auth/callback`).
 * NEXT_PUBLIC_SITE_URL wins when set (hosted environments). Otherwise the request's Host
 * header is used; Supabase only honours redirect URLs on its allow list
 * (`[auth] additional_redirect_urls`), so a forged Host cannot redirect elsewhere.
 */
export function resolveOrigin(input: {
  siteUrl?: string | undefined;
  host?: string | null | undefined;
  forwardedHost?: string | null | undefined;
  forwardedProto?: string | null | undefined;
}): string | null {
  const configured = input.siteUrl?.trim();
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
    } catch {
      // fall through to the request headers
    }
  }
  const host = (input.forwardedHost ?? input.host ?? "").split(",")[0]?.trim();
  if (!host || !/^[a-z0-9.\-:[\]]+$/i.test(host)) return null;
  const protoRaw = (input.forwardedProto ?? "").split(",")[0]?.trim().toLowerCase();
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
  const proto = protoRaw === "http" || protoRaw === "https" ? protoRaw : isLocal ? "http" : "https";
  return `${proto}://${host}`;
}

export const CALLBACK_PATH = "/auth/callback";
