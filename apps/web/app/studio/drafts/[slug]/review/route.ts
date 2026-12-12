import { requireStudio } from "../../../../../lib/auth/studio";
import { pageMarkdown, parseStudioDocuments } from "../../../../../lib/readiness/members";

export const dynamic = "force-dynamic";

/** Review copy of an early-access guide for counsel and policy reviewers. Staff only. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireStudio(`/studio/drafts/${encodeURIComponent(slug)}`);
  if (ctx.kind === "not_configured") return new Response("Not found", { status: 404 });
  const { data } = await ctx.supabase.rpc("studio_member_documents");
  const doc = parseStudioDocuments(data).find((d) => d.slug === slug);
  if (!doc || doc.kind !== "page") return new Response("Not found", { status: 404 });
  return new Response(pageMarkdown(doc), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${doc.slug}-review.md"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
