import { NextResponse } from "next/server";

/**
 * A redirect whose Location is a same-origin path, never an absolute URL.
 *
 * Behind a host's reverse proxy (Hostinger's LiteSpeed in front of server.js) the request URL
 * Next sees is the internal listen address, e.g. http://0.0.0.0:3000, so `new URL(path,
 * request.url)` sends the browser there. A relative Location (RFC 9110 §10.2.2) resolves
 * against the address the browser actually used.
 */
export function redirectToPath(path: string, status: 302 | 303 | 307 = 303): NextResponse {
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
    throw new Error("redirectToPath needs a same-origin path starting with a single /");
  }
  return new NextResponse(null, { status, headers: { Location: path } });
}
