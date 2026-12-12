import type { ReactNode } from "react";

/**
 * Small decorative glyphs on a 16px grid. Always aria-hidden: meaning is carried by the
 * adjacent text (design_system.md §3.5, §3.9). Distinct silhouettes so they survive
 * greyscale, forced colours and print.
 */
function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      {children}
    </svg>
  );
}

export type GlyphName =
  | "maturity-existing"
  | "maturity-emerging"
  | "maturity-speculative"
  | "discontinued"
  | "evidence-IV"
  | "evidence-MD"
  | "evidence-RD"
  | "evidence-PR"
  | "evidence-UC"
  | "tier-RTF"
  | "tier-RDC"
  | "tier-ED"
  | "tier-HE"
  | "tier-FIC"
  | "pen-nib"
  | "info"
  | "calendar-check"
  | "clock-rotate";

export function Glyph({ name }: { name: GlyphName }) {
  switch (name) {
    case "maturity-existing":
      return (
        <Svg>
          <circle cx="8" cy="8" r="5.5" fill="currentColor" />
        </Svg>
      );
    case "maturity-emerging":
      return (
        <Svg>
          <circle cx="8" cy="8" r="5.5" />
          <path d="M8 2.5a5.5 5.5 0 0 0 0 11z" fill="currentColor" stroke="none" />
        </Svg>
      );
    case "maturity-speculative":
      return (
        <Svg>
          <circle cx="8" cy="8" r="5.5" strokeDasharray="2 2" />
        </Svg>
      );
    case "discontinued":
      return (
        <Svg>
          <circle cx="8" cy="8" r="5.5" />
          <path d="M4 12 12 4" />
        </Svg>
      );
    case "evidence-IV":
      return (
        <Svg>
          <rect x="2" y="2" width="12" height="12" rx="1.5" fill="currentColor" />
          <path d="m4.8 8.2 2.2 2.2 4.2-4.6" stroke="var(--ds-evidence-bg, #fff)" strokeWidth="1.8" />
        </Svg>
      );
    case "evidence-MD":
      return (
        <Svg>
          <path d="M4 1.8h5.5L12.5 5v9.2H4z" fill="currentColor" />
        </Svg>
      );
    case "evidence-RD":
      return (
        <Svg>
          <path d="M6 2h4M6.8 2v4.2L3 13.2h10L9.2 6.2V2" fill="currentColor" />
        </Svg>
      );
    case "evidence-PR":
      return (
        <Svg>
          <rect x="2" y="3" width="12" height="10" rx="1" />
          <path d="M4.5 6h7M4.5 8.5h7M4.5 11h4" />
        </Svg>
      );
    case "evidence-UC":
      return (
        <Svg>
          <rect x="2" y="2" width="12" height="12" rx="1.5" strokeDasharray="2 1.5" />
          <path d="M6.3 6.3a1.8 1.8 0 1 1 2.4 1.7c-.5.2-.7.6-.7 1.1v.4" />
          <circle cx="8" cy="11.5" r=".6" fill="currentColor" />
        </Svg>
      );
    case "tier-RTF":
      return (
        <Svg>
          <rect x="3" y="3" width="10" height="10" fill="currentColor" />
        </Svg>
      );
    case "tier-RDC":
      return (
        <Svg>
          <path d="M8 2 14 8 8 14 2 8z" fill="currentColor" />
        </Svg>
      );
    case "tier-ED":
      return (
        <Svg>
          <path d="M8 2.5 14 13.5H2z" fill="currentColor" />
        </Svg>
      );
    case "tier-HE":
      return (
        <Svg>
          <path d="M8 2 14 8 8 14 2 8z" />
        </Svg>
      );
    case "tier-FIC":
    case "pen-nib":
      return (
        <Svg>
          <path d="M8 14.5 3.5 8 8 1.5 12.5 8z" />
          <path d="M8 14.5V8.5" />
          <circle cx="8" cy="7.5" r="1" fill="currentColor" />
        </Svg>
      );
    case "info":
      return (
        <Svg>
          <circle cx="8" cy="8" r="6.25" />
          <path d="M8 7.2v4" />
          <circle cx="8" cy="5" r=".7" fill="currentColor" />
        </Svg>
      );
    case "calendar-check":
      return (
        <Svg>
          <rect x="2" y="3" width="12" height="11" rx="1.5" />
          <path d="M2 6.5h12M5 1.5v3M11 1.5v3M5.8 10.2l1.6 1.6 3-3.2" />
        </Svg>
      );
    case "clock-rotate":
      return (
        <Svg>
          <path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9M2.5 2.5v2.5H5" />
          <path d="M8 5v3.2l2 1.3" />
        </Svg>
      );
  }
}
