/**
 * Brand tokens (design_system.md §2A.2). The ONLY place the product name may be written.
 * Lint (`no-restricted-syntax` in eslint.config.mjs of packages/ui and apps/web) fails CI if
 * the literal name appears anywhere else in source code.
 *
 * The name was adopted 2026-12-10 (DL168) and is subject to trade-mark clearance (DL60):
 * no logo mark exists; the wordmark is typeset.
 */
export const brand = {
  productName: "RobotID",
  productNameStatus: "pending-clearance",
  productNameMeaning:
    "knowing the identity of robots: what each robot is, what it can verifiably do, and what is claimed about it",
  productDescriptor: "an evidence-based robotics and physical-AI learning platform",
  /** Revision 2.8 (#DL173). Internal and repository use until trade-mark clearance, like the name. */
  tagline: "Know the robots. Be ready.",
  purpose:
    "helping adults be ready for the changes robots and physical AI are bringing to their work, their homes and their society",
  endorsement: "an Ikarus AI Labs initiative",
  endorserName: "Ikarus AI Labs",
  /** The endorser's icon, served by the app from public/brand/. Also the site icon. */
  endorserIconPath: "/brand/ikarus-ai-labs.png",
  dnModuleName: "DREAMS & NIGHTMARES",
  dnModuleAlias: "Future Robotics",
  dnTagline: "A speculative robotics universe by Ikarus AI Labs",
  wordmark: { kind: "typeset", family: "display", weight: 650, tracking: "0.04em", case: "as-set" },
} as const;

export type ProductNameStatus = "provisional" | "pending-clearance" | "cleared";
export type Brand = typeof brand;
