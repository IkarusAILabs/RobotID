import { brand } from "../tokens/brand";
import { Anchor } from "./Anchor";
import type { LinkComponent } from "./types";

export interface WordmarkProps {
  href?: string;
  linkAs?: LinkComponent;
}

/**
 * Typeset wordmark (design_system.md §2A.1): the product-name token set exactly as written,
 * weight 650, +0.04em tracking. No logo mark until trade-mark clearance.
 */
export function Wordmark({ href = "/", linkAs }: WordmarkProps) {
  const Link = linkAs ?? Anchor;
  return (
    <Link className="ds-wordmark" href={href}>
      {brand.productName}
      <span className="ds-sr-only"> home</span>
    </Link>
  );
}
