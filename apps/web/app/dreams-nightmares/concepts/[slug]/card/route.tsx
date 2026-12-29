import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brand, FICTION_LABEL } from "@platform/ui";
import { plainPremise, shorten } from "../../../../../lib/dreams/concepts";
import { loadConcept } from "../../../../../lib/dreams/load";

/** Kept like the concept page it belongs to; publishing revalidates both. */
export const dynamic = "force-static";
export const revalidate = 300;

/** DNM-06: the social card of a concept. The fiction label is part of the picture. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await params;
  const concept = await loadConcept(slug);
  if (!concept) return new Response("Not found", { status: 404 });
  const icon = await readFile(join(process.cwd(), "public/brand/ikarus-ai-labs.png"));
  const iconSrc = `data:image/png;base64,${icon.toString("base64")}`;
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
          backgroundColor: "#121836",
          color: "#f7f8fa",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <div style={{ display: "flex", padding: "12px 24px", fontSize: 40, fontWeight: 700, border: "3px solid #f2c77a", color: "#f2c77a" }}>
            {FICTION_LABEL}
          </div>
          <div style={{ fontSize: concept.code_name.length <= 22 ? 84 : 52, fontWeight: 700, marginTop: 32, lineHeight: 1.1 }}>
            {concept.code_name}
          </div>
          <div style={{ fontSize: 32, color: "#c9cfd8", marginTop: 20 }}>{shorten(plainPremise(concept.premise), 200)}</div>
          <div style={{ fontSize: 32, marginTop: 20 }}>Not a real device.</div>
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img */}
          <img src={iconSrc} width={64} height={64} alt="" />
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 20, fontSize: 24, color: "#c9cfd8" }}>
            <div>{`${brand.productName}: ${brand.dnModuleName}`}</div>
            <div style={{ marginTop: 4 }}>{brand.endorsement}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
