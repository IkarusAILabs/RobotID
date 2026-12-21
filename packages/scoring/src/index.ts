// @platform/scoring: pure, deterministic, I/O-free scoring (ADR-010). No clock, no randomness,
// no network; everything time- or user-dependent is passed in. Nothing here counts activity.
export * from "./weights.ts";
export * from "./levels.ts";
export * from "./rubric.ts";
export * from "./items.ts";
export * from "./ranks.ts";
export * from "./special-achievements.ts";
export * from "./quiz.ts";
export * from "./progression.ts";
export * from "./cases.ts";

/** Semver of this package's rule implementations (stored in scoring_rule_versions.package_version). */
export const SCORING_PACKAGE_VERSION = "0.3.0";
