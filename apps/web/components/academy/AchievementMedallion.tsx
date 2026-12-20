import { SPECIAL_ACHIEVEMENT_SUBTITLE } from "@platform/content-schema";

/**
 * A special-achievement medallion (design_system.md §5.22): a rounded hexagon with a thin double
 * ring, deliberately distinct from the core badge circle. It carries the mandatory subtitle and,
 * until the Dreams & Nightmares challenge engine exists, no earned state.
 */
export function AchievementMedallion({ name }: { name: string }) {
  return (
    <span
      className="achievement-medallion"
      role="img"
      aria-label={`${name}, ${SPECIAL_ACHIEVEMENT_SUBTITLE}, not awarded yet`}
    >
      <svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
        <polygon
          className="achievement-medallion__ring"
          points="48 10 81 29 81 67 48 86 15 67 15 29"
          strokeLinejoin="round"
        />
        <polygon
          className="achievement-medallion__ring achievement-medallion__ring--inner"
          points="48 19 74 34 74 62 48 77 22 62 22 34"
          strokeLinejoin="round"
        />
        <polygon className="achievement-medallion__disc" points="48 24 69 36 69 60 48 72 27 60 27 36" />
        <circle className="achievement-medallion__mark" cx="48" cy="47" r="7" />
      </svg>
    </span>
  );
}
