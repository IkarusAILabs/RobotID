import { isUuid } from "../../../../lib/auth/cookies";
import { getSessionContext } from "../../../../lib/auth/session";
import { EVIDENCE_BUCKET } from "../../../../lib/marketplace/session";

/**
 * GET /workspace/evidence/[document]: sends the person to a link to the file that works for one minute
 * and downloads it. For members of the company and for evidence reviewers; the database and the store
 * each decide. Everyone else gets the same answer as for a document that does not exist.
 */
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const notFound = () =>
  new Response("This document is not available.", { status: 404, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(_request: Request, { params }: { params: Promise<{ document: string }> }): Promise<Response> {
  const { document } = await params;
  const session = await getSessionContext();
  if (session.kind !== "signed_in" || !isUuid(document)) return notFound();
  try {
    const { data, error } = await session.supabase.rpc("evidence_file", { p_document_id: document });
    const file = data as { path?: unknown; name?: unknown } | null;
    if (error || typeof file?.path !== "string" || typeof file.name !== "string") return notFound();
    const link = await session.supabase.storage.from(EVIDENCE_BUCKET).createSignedUrl(file.path, 60, { download: file.name });
    if (link.error) return notFound();
    return new Response(null, { status: 303, headers: { ...HEADERS, Location: link.data.signedUrl } });
  } catch {
    return notFound();
  }
}
