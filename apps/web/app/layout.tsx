import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { brand } from "@platform/ui";
import { PREFERENCES_BOOT_SCRIPT } from "../lib/preferences";
import { ShellWithPath } from "../components/ShellWithPath";
import { marketplaceOpen } from "../lib/marketplace/open";
import { siteMenu } from "../lib/nav";
import { siteUrl } from "../lib/seo/site";
import "./globals.css";

const description = `${brand.tagline} ${brand.productName} ${brand.summary}`;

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

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The head script may add data-* preference attributes to <html> before React hydrates.
    <html lang="en-GB" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_BOOT_SCRIPT }} />
      </head>
      <body>
        <ShellWithPath menu={siteMenu(await marketplaceOpen())}>{children}</ShellWithPath>
      </body>
    </html>
  );
}
