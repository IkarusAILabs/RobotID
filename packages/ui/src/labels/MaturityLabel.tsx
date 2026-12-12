import { Glyph } from "./glyphs";
import { maturityText, type Maturity } from "../tokens/vocabularies";

export interface MaturityLabelProps {
  maturity: Maturity;
  /** "Existing, discontinued" variant (§3.5.1). Only meaningful with maturity="existing". */
  discontinued?: boolean;
  /** Optional TRL band, e.g. "5–7". */
  trl?: string;
  /** Whether the TRL band is an editorial inference (must then be said in words, §5.3). */
  trlInferred?: boolean;
}

/**
 * Maturity badge (design_system.md §3.5.1, §5.3): glyph + visible text, colour only reinforces.
 * The speculative variant uses a dashed border so it also differs in silhouette.
 */
export function MaturityLabel({ maturity, discontinued, trl, trlInferred }: MaturityLabelProps) {
  const text = maturityText[maturity];
  const showDiscontinued = discontinued === true && maturity === "existing";
  const className = [
    "ds-chip",
    `ds-chip--maturity-${maturity}`,
    maturity === "speculative" ? "ds-chip--dashed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={className} data-maturity={maturity}>
      <span className="ds-chip__glyph">
        <Glyph name={showDiscontinued ? "discontinued" : `maturity-${maturity}`} />
      </span>
      <span className="ds-sr-only">Maturity: </span>
      <span>
        {text}
        {showDiscontinued ? ", discontinued" : ""}
      </span>
      {trl ? (
        <span className="ds-chip__qualifier">
          {" · "}TRL {trl}
          {trlInferred ? " (editorial inference)" : ""}
        </span>
      ) : null}
    </span>
  );
}
