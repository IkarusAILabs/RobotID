import { brand } from "../tokens/brand";

/**
 * Endorsement lock-up (design_system.md §2A.3), horizontal variant: wordmark first,
 * 1px rule, then the Ikarus AI Labs icon (decorative) and "an Ikarus AI Labs initiative" in
 * text.secondary.
 */
export function EndorsementLockup() {
  return (
    <p className="ds-lockup">
      <span className="ds-lockup__wordmark">{brand.productName}</span>
      <span className="ds-lockup__rule" aria-hidden="true" />
      <span className="ds-lockup__endorsement">
        <img className="ds-lockup__icon" src={brand.endorserIconPath} alt="" width={20} height={20} />
        {brand.endorsement}
      </span>
    </p>
  );
}
