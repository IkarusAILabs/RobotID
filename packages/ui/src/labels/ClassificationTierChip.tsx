import { Glyph } from "./glyphs";
import { tierText, type ClassificationTier } from "../tokens/vocabularies";

export interface ClassificationTierChipProps {
  tier: ClassificationTier;
  /**
   * Required in spirit for HE (Hypothetical): "Projected from: …" (extension spec §4 rule 5).
   * Rendered as a visible line after the chip text.
   */
  projectedFrom?: string;
}

/**
 * Content classification tier chip for speculative-concept elements
 * (design_system.md §3.5.4): glyph + chip text + full name for screen readers.
 * RDC and ED share a hue and differ by glyph and text; HE is dashed; FIC is plum.
 */
export function ClassificationTierChip({ tier, projectedFrom }: ClassificationTierChipProps) {
  const { chip, name } = tierText[tier];
  const className = [
    "ds-chip",
    `ds-chip--tier-${tier.toLowerCase()}`,
    tier === "HE" ? "ds-chip--dashed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={className} data-tier={tier}>
      <span className="ds-chip__glyph">
        <Glyph name={`tier-${tier}`} />
      </span>
      <span className="ds-sr-only">Classification: {name}</span>
      <span aria-hidden="true">{chip}</span>
      {projectedFrom ? (
        <span className="ds-chip__qualifier">{` · Projected from: ${projectedFrom}`}</span>
      ) : null}
    </span>
  );
}
