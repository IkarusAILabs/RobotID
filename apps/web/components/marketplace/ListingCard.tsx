import Link from "next/link";
import type { ReactNode } from "react";
import { formatDay } from "../../lib/learning/academy";
import { priceText } from "../../lib/marketplace/commercial";
import { countryName } from "../../lib/marketplace/countries";
import type { FoundListing } from "../../lib/marketplace/search";
import { STAGE_LABELS } from "../../lib/marketplace/solutions";
import { card } from "../ui-classes";

/** One published solution in a list. "words": how many were searched. */
export function ListingCard({ listing: l, words = 0, children }: { listing: FoundListing; words?: number; children?: ReactNode }) {
  return (
    <li className={card}>
      <h3 className="break-words text-xl font-semibold">
        <Link href={`/solutions/${l.slug}`}>{l.name}</Link>
      </h3>
      <p className="mb-2 text-sm text-ink-secondary">
        {l.company}
        {l.countryCode ? `, ${countryName(l.countryCode)}` : ""}
      </p>
      <p className="mb-2">{l.summary}</p>
      <ul className="mb-3 text-sm">
        <li>{l.stage ? STAGE_LABELS[l.stage] : "Development stage not provided"}</li>
        <li>For: {l.problems.join(", ") || "not provided"}</li>
        <li>
          Price: {priceText(l.commercial.offer) || "not provided"}
          {l.commercial.offer ? ` (updated ${formatDay(l.commercial.offer.at)})` : ""}
        </li>
        {words > 1 ? (
          <li>
            Has {l.matched} of your {words} words
          </li>
        ) : null}
        {l.unstated ? <li className="font-semibold">Does not say, or cannot be compared, for at least one filter</li> : null}
      </ul>
      {children}
    </li>
  );
}
