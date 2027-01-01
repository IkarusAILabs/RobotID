/**
 * Brand tokens (design_system.md §2A.2). The ONLY place the product name may be written.
 * Lint (`no-restricted-syntax` in eslint.config.mjs of packages/ui and apps/web) fails CI if
 * the literal name appears anywhere else in source code.
 *
 * The name was adopted 2026-12-10 (DL168) and is subject to trade-mark clearance (DL60):
 * no logo mark exists; the wordmark is typeset.
 */
const DEFAULT_PRODUCT_NAME = "RobotID";
const DEFAULT_PRODUCT_NAME_STATUS: ProductNameStatus = "pending-clearance";

/**
 * Naming gate (PRD-06, DS-01). A build may run under a neutral working title instead of the
 * default name, for example the closed beta (backlog §11.1, increment C), by setting
 * NEXT_PUBLIC_PRODUCT_NAME before `next build`. Every surface reads `brand.productName`, so the
 * whole site follows. A value that is empty, too long or has unusual characters is ignored.
 */
export function resolveProductName(override: string | undefined): { name: string; status: ProductNameStatus } {
  const value = override?.trim();
  if (value && value !== DEFAULT_PRODUCT_NAME && /^[\p{L}\p{N}][\p{L}\p{N} .&'-]{0,39}$/u.test(value)) {
    return { name: value, status: "working-title" };
  }
  return { name: DEFAULT_PRODUCT_NAME, status: DEFAULT_PRODUCT_NAME_STATUS };
}

// Written out in full so Next inlines it at build time in server and browser code alike.
const resolved = resolveProductName(process.env.NEXT_PUBLIC_PRODUCT_NAME);

export const brand = {
  productName: resolved.name,
  productNameStatus: resolved.status,
  productNameMeaning:
    "knowing the identity of robots: what each robot is, what it can verifiably do, and what is claimed about it",
  productDescriptor: "an evidence-led robotics intelligence platform",
  /** Replaces the Revision 2.8 line (#DL173), which stays as academyTagline. Subject to trade-mark clearance, like the name. */
  tagline: "Discover robotics solutions. Understand their evidence.",
  /** Follows the product name in search and sharing descriptions. Only what the site does today. */
  summary:
    "shows what robots can do, how far they have been deployed and what evidence supports each claim. Every claim is sourced, dated and checked by a second editor.",
  purpose: "to make robotics solutions easier to find, understand, compare and evaluate",
  /** The Readiness Academy's own line: supporting content, not the product's tagline. */
  academyTagline: "Know the robots. Be ready.",
  endorsement: "an Ikarus AI Labs initiative",
  endorserName: "Ikarus AI Labs",
  /** The company that operates the site. Ends with a full stop, so it can close a sentence. */
  operatorName: "Ikarus Career Ltd.",
  /** The wider mission of the endorser that this product belongs to. */
  missionName: "SafeAI",
  /** The endorser's icon, served by the app from public/brand/. Also the site icon. */
  endorserIconPath: "/brand/ikarus-ai-labs.png",
  dnModuleName: "Dreams & Nightmares",
  dnModuleAlias: "Future Robotics",
  dnTagline: "A speculative robotics universe by Ikarus AI Labs",
  wordmark: { kind: "typeset", family: "display", weight: 650, tracking: "0.04em", case: "as-set" },
} as const;

export type ProductNameStatus = "provisional" | "pending-clearance" | "cleared" | "working-title";
export type Brand = typeof brand;
