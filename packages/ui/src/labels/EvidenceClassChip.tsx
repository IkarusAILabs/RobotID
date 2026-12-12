import { Glyph } from "./glyphs";
import { evidenceClassText, type EvidenceClass } from "../tokens/vocabularies";

export interface EvidenceClassChipProps {
  evidenceClass: EvidenceClass;
  /** Optional short qualifier, e.g. "Lab, 2019". */
  qualifier?: string;
  /** Show the full class name visibly instead of the code only (e.g. in legends). */
  showName?: boolean;
}

/**
 * Evidence class chip (design_system.md §3.5.2, §5.2). One neutral style for every class:
 * classes differ by code, glyph and fill pattern, never by colour (not a traffic light).
 * The code is never read alone: screen readers get "Evidence class: <full name>".
 * "UC" always shows the word "Unverified".
 */
export function EvidenceClassChip({ evidenceClass, qualifier, showName }: EvidenceClassChipProps) {
  const { name, description } = evidenceClassText[evidenceClass];
  const isUnverified = evidenceClass === "UC";
  const className = ["ds-chip", "ds-chip--evidence", isUnverified ? "ds-chip--dashed" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={className} data-evidence-class={evidenceClass} title={`${name}: ${description}`}>
      <span className="ds-chip__glyph">
        <Glyph name={`evidence-${evidenceClass}`} />
      </span>
      <span className="ds-sr-only">Evidence class: {name}</span>
      <span className="ds-chip__code" aria-hidden="true">
        {evidenceClass}
      </span>
      {isUnverified ? <span aria-hidden="true">Unverified</span> : null}
      {showName && !isUnverified ? <span aria-hidden="true">{name}</span> : null}
      {qualifier ? <span className="ds-chip__qualifier">{` · ${qualifier}`}</span> : null}
    </span>
  );
}
