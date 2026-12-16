import type { ReactNode } from "react";
import { badgeStage } from "../../lib/learning/academy";

/**
 * A core badge medallion (design_system.md §5.22): a circle with a 2px control ring and a line
 * pictogram, 64px inline. The badge name and stage sit beside it in the page, so the accessible
 * name carries both plus the state. No rarity, no confetti, no share button.
 */

const GLYPHS: Readonly<Record<string, ReactNode>> = {
  // Document with two lines: evidence and claims.
  evidence_claims: (
    <>
      <path d="M36 26h18l8 8v36H36z" />
      <path d="M54 26v9h8" />
      <path d="M42 44h12M42 52h12M42 60h8" />
    </>
  ),
  // Concentric arcs and a dot: sensing.
  sensing_perception: (
    <>
      <circle cx="48" cy="56" r="4" />
      <path d="M36 47a16 16 0 0 1 24 0" />
      <path d="M31 41a24 24 0 0 1 34 0" />
    </>
  ),
  // Robot head with an antenna: autonomy and human control.
  autonomy_human_control: (
    <>
      <rect x="31" y="34" width="34" height="30" rx="6" />
      <path d="M48 34V24" />
      <circle cx="48" cy="22" r="2.5" />
      <path d="M40 46h1M55 46h1M40 56h16" />
    </>
  ),
  // An eye: oversight.
  human_oversight: (
    <>
      <path d="M28 48c8-11 32-11 40 0-8 11-32 11-40 0z" />
      <circle cx="48" cy="48" r="5" />
    </>
  ),
  // A lamp: responsible innovation.
  responsible_innovation: (
    <>
      <path d="M39 54a10 10 0 1 1 18 0c0 5-4 6-4 10h-10c0-4-4-5-4-10z" />
      <path d="M43 68h10M45 73h6" />
    </>
  ),
  // A path that forks: dual use.
  dual_use_awareness: (
    <>
      <path d="M48 70V48" />
      <path d="M48 48c0-8 6-14 14-14M48 48c0-8-6-14-14-14" />
      <circle cx="62" cy="31" r="3" />
      <circle cx="34" cy="31" r="3" />
    </>
  ),
  // A horizon with a low sun: futures.
  futures_thinking: (
    <>
      <path d="M28 58h40" />
      <path d="M38 58a10 10 0 0 1 20 0" />
      <path d="M32 66h32" />
    </>
  ),
  // A shield: safety and resilience.
  safety_resilience: (
    <>
      <path d="M48 24l16 6v12c0 11-8 18-16 22-8-4-16-11-16-22V30z" />
      <path d="M41 47l5 5 9-10" />
    </>
  ),
};

export function BadgeMedallion({
  code,
  name,
  levelNo,
  earned,
}: {
  code: string;
  name: string;
  levelNo: number;
  earned: boolean;
}) {
  const stage = badgeStage(levelNo);
  const label = `${name}${stage ? `, ${stage}` : ""}: ${earned ? "earned" : "not earned yet"}`;
  return (
    <span
      className={`badge-medallion${earned ? " badge-medallion--earned" : ""}`}
      role="img"
      aria-label={label}
      data-testid={`badge-medallion-${code}`}
    >
      <svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
        <circle cx="48" cy="48" r="45" className="badge-medallion__ring" />
        <circle cx="48" cy="48" r="38" className="badge-medallion__disc" />
        <g className="badge-medallion__glyph">{GLYPHS[code] ?? <circle cx="48" cy="48" r="10" />}</g>
      </svg>
    </span>
  );
}
