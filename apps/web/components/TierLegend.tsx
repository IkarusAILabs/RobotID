import { ClassificationTierChip, CLASSIFICATION_TIERS } from "@platform/ui";
import { LABEL_GUIDE_PATH, TIER_GUIDE } from "../lib/dreams/labels";

/** The five tiers with their meanings, and the way to the full explanation (DNM-10). */
export function TierLegend() {
  return (
    <details className="mb-4 max-w-3xl" data-testid="tier-legend">
      <summary className="cursor-pointer font-medium">What the labels mean</summary>
      <dl className="mt-3 grid gap-3">
        {CLASSIFICATION_TIERS.map((t) => (
          <div key={t}>
            <dt>
              <ClassificationTierChip tier={t} />
            </dt>
            <dd className="m-0 mt-1 text-sm">{TIER_GUIDE[t].meaning}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3">
        <a href={LABEL_GUIDE_PATH}>How we label futures and fiction</a>
      </p>
    </details>
  );
}
