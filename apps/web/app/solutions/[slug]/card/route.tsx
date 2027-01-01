import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brand } from "@platform/ui";
import { parseListing } from "../../../../lib/marketplace/listings";
import { short } from "../../../../lib/marketplace/seo";
import { STAGE_LABELS } from "../../../../lib/marketplace/solutions";
import { createSupabasePublicClient } from "../../../../lib/supabase/public";

/**
 * The picture beside a shared link. Made from what a visitor can read, so there is none until the marketplace is open. Not kept,
 * so that it goes when the listing does.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await params;
  const supabase = createSupabasePublicClient({ expected: ["42501", "PGRST202"] });
  const answer = supabase ? await supabase.rpc("marketplace_listing", { p_slug: slug }) : null;
  const listing = answer && !answer.error ? parseListing(answer.data) : null;
  if (!listing || typeof listing === "string") return new Response("Not found", { status: 404 });
  const { solution, company } = listing;
  const icon = await readFile(join(process.cwd(), "public/brand/ikarus-ai-labs.png"));
  const iconSrc = `data:image/png;base64,${icon.toString("base64")}`;
  const name = short(solution.texts.name, 80);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 72px",
          backgroundColor: "#0f131a",
          color: "#f7f8fa",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 30, color: "#7fb0ee" }}>{`Listed on ${brand.productName}`}</div>
          <div style={{ fontSize: name.length <= 30 ? 80 : 54, fontWeight: 700, marginTop: 12, lineHeight: 1.1 }}>{name}</div>
          <div style={{ fontSize: 34, marginTop: 20 }}>{short(company.name, 70)}</div>
          <div style={{ fontSize: 28, color: "#c9cfd8", marginTop: 20 }}>
            {solution.stage ? STAGE_LABELS[solution.stage] : "Development stage not provided"}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img */}
          <img src={iconSrc} width={64} height={64} alt="" />
          <div style={{ display: "flex", marginLeft: 20, maxWidth: 960, fontSize: 26, color: "#c9cfd8" }}>
            Stated by the company. Not tested or certified by us.
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "no-store" } },
  );
}
