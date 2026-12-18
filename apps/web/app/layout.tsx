import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { brand } from "@platform/ui";
import { PreferenceSync } from "../components/PreferenceSync";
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

/**
 * The immersive direction is designed dark-first (immersive_redesign.md §2.2), so the site sets
 * data-theme="dark". The light tokens remain for data-theme="light" once a theme switch exists.
 */
export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0a101c",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" data-theme="dark">
      <body>
        <PreferenceSync />
        <ShellWithPath>{children}</ShellWithPath>
      </body>
    </html>
  );
}
