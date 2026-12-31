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
  productDescriptor: "an evidence-based robotics and physical-AI learning platform",
  /** Revision 2.8 (#DL173). Internal and repository use until trade-mark clearance, like the name. */
  tagline: "Know the robots. Be ready.",
  purpose:
    "helping adults be ready for the changes robots and physical AI are bringing to their work, their homes and their society",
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
