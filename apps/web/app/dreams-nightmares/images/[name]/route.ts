import { IMAGE_NAME } from "../../../../lib/dreams/concepts";
import { IMAGE_CONTENT_TYPE, imageKind } from "../../../../lib/models/glb";
import { CONCEPT_IMAGE_BUCKET } from "../../../../lib/studio/concept-images";
import { createSupabasePublicClient } from "../../../../lib/supabase/public";

/**
 * An image of a published concept. The store lets visitors read only images that a published copy
 * shows, so a withdrawn or unreviewed one is not found. Browsers keep it for an hour at most.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }): Promise<Response> {
  const { name } = await params;
  const supabase = IMAGE_NAME.test(name) ? createSupabasePublicClient() : null;
  const file = supabase ? await supabase.storage.from(CONCEPT_IMAGE_BUCKET).download(`images/${name}`) : null;
  if (!file?.data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  const bytes = await file.data.arrayBuffer();
  const kind = imageKind(new Uint8Array(bytes));
  if (!kind) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(bytes, {
    headers: { "Content-Type": IMAGE_CONTENT_TYPE[kind], "Cache-Control": "public, max-age=3600" },
  });
}
