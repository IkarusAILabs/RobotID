import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brand, type Maturity } from "@platform/ui";
import { loadProfile } from "../../../../lib/profile/load";
import { shareCard } from "../../../../lib/profile/share-card";

/** Kept like the profile page it belongs to; publishing revalidates both. */
export const dynamic = "force-static";
export const revalidate = 300;

/** The dark-theme maturity colours of packages/ui/src/tokens.css (no CSS variables here). */
const CHIP: Record<Maturity, { color: string; backgroundColor: string }> = {
  existing: { color: "#7fd6cc", backgroundColor: "#0f2e2c" },
  emerging: { color: "#9dc0f2", backgroundColor: "#14263f" },
  speculative: { color: "#c3cad5", backgroundColor: "#232936" },
};

function nameSize(name: string): number {
  if (name.length <= 22) return 88;
  return name.length <= 44 ? 64 : 46;
}

/** CAT-15: the social card of one published profile. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await params;
  const loaded = await loadProfile(slug);
  if (!loaded) return new Response("Not found", { status: 404 });
  const card = shareCard(loaded.profile);
  const chip = CHIP[card.maturity ?? "speculative"];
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
          backgroundColor: "#0f131a",
          color: "#f7f8fa",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <div style={{ fontSize: 30, color: "#7fb0ee" }}>{`${brand.productName} evidence profile`}</div>
          <div style={{ fontSize: nameSize(card.name), fontWeight: 700, marginTop: 12, lineHeight: 1.1 }}>{card.name}</div>
          <div
            style={{
              display: "flex",
              marginTop: 28,
              padding: "10px 24px",
              fontSize: 34,
              borderRadius: 12,
              border: `2px ${card.maturity === "speculative" ? "dashed" : "solid"} ${chip.color}`,
              ...chip,
            }}
          >
            {`Maturity: ${card.maturityLabel}`}
          </div>
          {card.status ? (
            <div style={{ fontSize: 32, marginTop: 24 }}>{`Deployment status: ${card.status}`}</div>
          ) : null}
          <div style={{ fontSize: 28, color: "#c9cfd8", marginTop: 12 }}>{card.evidence}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img */}
          <img src={iconSrc} width={64} height={64} alt="" />
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 20, maxWidth: 960, fontSize: 24, color: "#c9cfd8" }}>
            <div>{brand.endorsement}</div>
            <div style={{ marginTop: 4 }}>{card.nonAffiliation}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
