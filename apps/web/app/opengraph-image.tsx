import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brand } from "@platform/ui";
import { marketplaceOpen } from "../lib/marketplace/open";

export const alt = `${brand.productName}. ${brand.tagline} ${brand.endorsement}.`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social card for every page without its own (1200×630, dark canvas, Ikarus icon). */
export default async function OpengraphImage() {
  // Listings use this card too once the marketplace is open, and the sentence about claims is not true of them.
  const open = await marketplaceOpen();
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
          padding: "72px 80px",
          backgroundColor: "#0f131a",
          color: "#f7f8fa",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: 4 }}>{brand.productName}</div>
          <div style={{ fontSize: 52, color: "#7fb0ee", marginTop: 16 }}>{brand.tagline}</div>
          <div style={{ fontSize: 32, color: "#c9cfd8", marginTop: 28, maxWidth: 940 }}>
            {open
              ? "Companies describe their solutions. We say what has been checked and what has not."
              : "Every claim sourced, dated and checked by a second editor."}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img */}
          <img src={iconSrc} width={72} height={72} alt="" />
          <div style={{ fontSize: 28, color: "#c9cfd8", marginLeft: 20 }}>{brand.endorsement}</div>
        </div>
      </div>
    ),
    size,
  );
}
