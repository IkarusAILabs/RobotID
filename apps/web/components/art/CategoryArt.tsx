import type { ReactNode } from "react";
import type { CategoryCode } from "../../lib/universe/categories";

/** Line illustrations for the category cards: generic shapes, never a specific product. */
export function CategoryArt({ code }: { code: CategoryCode }) {
  return (
    <svg viewBox="0 0 160 100" className="ds-card__art" aria-hidden="true" focusable="false">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse cx="80" cy="88" rx="46" ry="6" strokeOpacity="0.35" />
        {ART[code]}
      </g>
    </svg>
  );
}

const ART: Record<CategoryCode, ReactNode> = {
  humanoid: (
    <>
      <rect x="70" y="10" width="20" height="18" rx="7" />
      <line x1="74" y1="18" x2="86" y2="18" stroke="#5fd0c2" />
      <rect x="64" y="32" width="32" height="28" rx="8" />
      <path d="M64 36 L54 56 M96 36 L106 56" />
      <path d="M72 60 L70 86 M88 60 L90 86" />
    </>
  ),
  industrial: (
    <>
      <rect x="58" y="76" width="34" height="10" rx="3" />
      <path d="M75 76 L68 46 L100 30 L112 40" />
      <circle cx="68" cy="46" r="5" />
      <circle cx="100" cy="30" r="4" />
      <path d="M112 40 L110 50 M116 38 L118 48" stroke="#f2c77a" />
    </>
  ),
  healthcare: (
    <>
      <rect x="52" y="34" width="56" height="40" rx="10" />
      <path d="M80 44 V64 M70 54 H90" stroke="#5fd0c2" />
      <circle cx="62" cy="82" r="4" />
      <circle cx="98" cy="82" r="4" />
    </>
  ),
  domestic: (
    <>
      <ellipse cx="80" cy="72" rx="30" ry="10" />
      <path d="M50 72 V66 Q80 50 110 66 V72" />
      <circle cx="80" cy="63" r="3" fill="#5fd0c2" stroke="none" />
      <path d="M40 40 L80 18 L120 40" strokeOpacity="0.5" />
    </>
  ),
  mobility: (
    <>
      <path d="M44 70 V58 Q48 44 62 42 H98 Q112 44 116 58 V70 Z" />
      <circle cx="58" cy="74" r="7" />
      <circle cx="102" cy="74" r="7" />
      <rect x="72" y="32" width="16" height="10" rx="3" stroke="#5fd0c2" />
    </>
  ),
  agricultural: (
    <>
      <path d="M40 84 Q60 70 80 84 Q100 70 120 84" strokeOpacity="0.5" />
      <path d="M60 64 V84 M80 58 V84 M100 64 V84" stroke="#5fd0c2" />
      <path d="M60 64 Q54 58 52 50 Q60 54 60 64 M80 58 Q86 50 90 44 Q80 46 80 58 M100 64 Q106 58 108 52 Q100 54 100 64" />
    </>
  ),
  drones: (
    <>
      <rect x="70" y="44" width="20" height="12" rx="4" />
      <path d="M70 48 L52 38 M90 48 L108 38 M70 54 L52 64 M90 54 L108 64" />
      <ellipse cx="50" cy="36" rx="12" ry="3" />
      <ellipse cx="110" cy="36" rx="12" ry="3" />
      <ellipse cx="50" cy="66" rx="12" ry="3" />
      <ellipse cx="110" cy="66" rx="12" ry="3" />
    </>
  ),
  space: (
    <>
      <circle cx="80" cy="46" r="20" />
      <ellipse cx="80" cy="46" rx="38" ry="10" transform="rotate(-18 80 46)" stroke="#5fd0c2" />
      <circle cx="34" cy="22" r="1.5" />
      <circle cx="126" cy="70" r="1.5" />
      <circle cx="122" cy="18" r="1.5" />
    </>
  ),
  ocean: (
    <>
      <path d="M32 20 Q44 12 56 20 Q68 28 80 20 Q92 12 104 20 Q116 28 128 20" strokeOpacity="0.5" />
      <rect x="50" y="42" width="54" height="22" rx="11" />
      <path d="M50 53 L38 44 V62 Z" />
      <circle cx="94" cy="53" r="4" stroke="#5fd0c2" />
      <path d="M108 50 L124 44 M108 56 L124 62" stroke="#f2c77a" />
    </>
  ),
  microrobots: (
    <>
      <path d="M30 28 Q80 12 130 28 M30 74 Q80 58 130 74" strokeOpacity="0.5" />
      <rect x="58" y="34" width="44" height="20" rx="10" transform="rotate(-12 80 44)" />
      <line x1="78" y1="34" x2="82" y2="54" />
      <circle cx="96" cy="41" r="3" stroke="#5fd0c2" />
    </>
  ),
  research: (
    <>
      <path d="M70 20 V44 L54 76 Q52 84 60 84 H100 Q108 84 106 76 L90 44 V20" />
      <line x1="66" y1="20" x2="94" y2="20" />
      <path d="M60 68 H100" stroke="#5fd0c2" />
    </>
  ),
  security: (
    <>
      <rect x="52" y="30" width="56" height="44" rx="6" />
      <path d="M62 44 H98 M62 54 H90 M62 64 H84" strokeOpacity="0.7" />
      <path d="M44 84 H116" />
    </>
  ),
};
