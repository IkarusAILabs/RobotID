/**
 * Build identity for the live-site check (ADR-017). Static: generated once per build, so it
 * reports the build that is actually serving, and reads no request data.
 */
export const dynamic = "force-static";

export function GET(): Response {
  return Response.json({
    commit: process.env.BUILD_COMMIT ?? "unknown",
    builtAt: process.env.BUILD_TIME ?? null,
  });
}
