/** Motion tokens (design_system.md §3.8). Durations in milliseconds. */
export const motion = {
  duration: { instant: 0, fast: 120, base: 200, slow: 320, camera: 480 },
  easing: {
    standard: [0.2, 0, 0, 1],
    enter: [0, 0, 0, 1],
    exit: [0.3, 0, 1, 1],
  },
  reduced: { maxDuration: 120, allowTransform: false, cameraTween: false, autoRotate: false },
} as const;

/** True when the OS asks for reduced motion. Safe to call on the server (returns false). */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
