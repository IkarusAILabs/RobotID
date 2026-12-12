import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { brand } from "@platform/ui";
import { ShellWithPath } from "../components/ShellWithPath";
import { siteUrl } from "../lib/seo/site";
import "./globals.css";

const description = `${brand.tagline} ${brand.productName} helps adults get ready for the changes robots and physical AI are bringing to their work, their homes and their safety. Every claim is sourced, dated and checked by a second editor.`;

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: {
    default: `${brand.productName}: ${brand.tagline}`,
    template: `%s · ${brand.productName}`,
  },
  description,
  applicationName: brand.productName,
  openGraph: {
    type: "website",
    siteName: brand.productName,
    locale: "en_GB",
    title: `${brand.productName}: ${brand.tagline}`,
    description,
  },
  twitter: { card: "summary_large_image", title: `${brand.productName}: ${brand.tagline}`, description },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0f131a" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <ShellWithPath>{children}</ShellWithPath>
      </body>
    </html>
  );
}
