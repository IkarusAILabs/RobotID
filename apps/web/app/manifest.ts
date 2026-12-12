import type { MetadataRoute } from "next";
import { brand } from "@platform/ui";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.productName,
    short_name: brand.productName,
    description: `${brand.tagline} ${brand.productName} is ${brand.productDescriptor}, ${brand.endorsement}.`,
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "en-GB",
    background_color: "#f7f8fa",
    theme_color: "#0f131a",
    icons: [{ src: "/icon.png", sizes: "240x240", type: "image/png", purpose: "any" }],
  };
}
