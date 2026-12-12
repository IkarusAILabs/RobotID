import { Glyph } from "../labels/glyphs";
import { brand } from "../tokens/brand";

export const FICTION_LABEL = "SPECULATIVE CONCEPT — FICTIONAL";

export interface FictionBannerProps {
  /** Concept code name, e.g. "PROJECT CHRYSALIS". */
  conceptName?: string;
  /** Show the module tagline (§5.10). Defaults to true. */
  showTagline?: boolean;
  /** Link to "How we label fiction". Omit to hide the link. */
  labelPolicyHref?: string;
}

/**
 * Fiction label banner (design_system.md §3.5.6, §5.10): a region labelled
 * "Fiction notice" carrying the exact text "SPECULATIVE CONCEPT — FICTIONAL".
 * Square corners and plum plate so a concept is never mistaken for an evidence profile.
 */
export function FictionBanner({ conceptName, showTagline = true, labelPolicyHref }: FictionBannerProps) {
  return (
    <section className="ds-fiction-banner" aria-label="Fiction notice" data-fiction-banner="">
      <p className="ds-fiction-banner__label">
        <span className="ds-chip__glyph">
          <Glyph name="pen-nib" />
        </span>
        <span>{FICTION_LABEL}</span>
      </p>
      {conceptName ? <p className="ds-fiction-banner__meta">{conceptName}</p> : null}
      {showTagline ? <p className="ds-fiction-banner__meta">{brand.dnTagline}</p> : null}
      {labelPolicyHref ? <a href={labelPolicyHref}>How we label fiction</a> : null}
    </section>
  );
}
