/**
 * Capability checks for the WebGL viewer (design_system.md §5.13.8). The 2D view is used when
 * WebGL 2 is missing, the reader asked for less data or motion where that matters, or the
 * renderer fails. Pure functions so they can be tested without a GPU.
 */

export type FallbackReason =
  "no-webgl2" | "context-lost" | "render-error" | "slow-device" | "reader-choice";

export const FALLBACK_TEXT: Record<FallbackReason, string> = {
  "no-webgl2": "Your browser or device does not support WebGL 2, so the 2D view is shown.",
  "context-lost": "The 3D view stopped responding, so the 2D view is shown.",
  "render-error": "The 3D model could not be shown, so the 2D view is shown.",
  "slow-device": "The 3D view was running slowly on this device, so the 2D view is shown.",
  "reader-choice": "Showing the 2D view.",
};

/** Shared reassurance line: no fact lives only in 3D. */
export const FALLBACK_REASSURANCE = "All facts are available here.";

interface CanvasFactory {
  createElement(tag: "canvas"): { getContext(kind: string, options?: object): unknown };
}

/** True when a WebGL 2 context can be created. Never throws. */
export function hasWebGL2(
  doc: CanvasFactory | undefined = typeof document === "undefined" ? undefined : document,
): boolean {
  if (!doc) return false;
  try {
    const canvas = doc.createElement("canvas");
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    return Boolean(gl);
  } catch {
    return false;
  }
}

interface MotionEnv {
  matchMedia?: (query: string) => { matches: boolean };
  documentElement?: { dataset: Record<string, string | undefined> };
}

/**
 * Reduced motion: the in-app setting (data-motion on <html>) wins in both directions,
 * otherwise the OS preference (design_system.md §3.8).
 */
export function readsReducedMotion(env: MotionEnv | null = defaultEnv()): boolean {
  if (!env) return true;
  const setting = env.documentElement?.dataset.motion;
  if (setting === "reduced") return true;
  if (setting === "full") return false;
  try {
    return Boolean(env.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  } catch {
    return false;
  }
}

/** The browser asked to save data: do not download a 3D scene unasked. */
export function readsSaveData(
  nav: { connection?: { saveData?: boolean } } | undefined = defaultNav(),
): boolean {
  return Boolean(nav?.connection?.saveData);
}

/** null on the server: there is no reader preference to read yet. */
function defaultEnv(): MotionEnv | null {
  if (typeof window === "undefined") return null;
  const env: MotionEnv = { documentElement: document.documentElement };
  if (typeof window.matchMedia === "function") env.matchMedia = window.matchMedia.bind(window);
  return env;
}

function defaultNav(): { connection?: { saveData?: boolean } } | undefined {
  if (typeof navigator === "undefined") return undefined;
  return navigator as unknown as { connection?: { saveData?: boolean } };
}

/**
 * Rolling frame-time check used instead of drei's PerformanceMonitor. Feed it frame deltas in
 * seconds; it answers "ok", "degrade" (drop pixel ratio) or "fallback" (switch to 2D) after a
 * full window of samples.
 */
export function createFrameBudget({
  window = 90,
  degradeBelowFps = 30,
  fallbackBelowFps = 14,
} = {}) {
  let samples: number[] = [];
  return {
    push(deltaSeconds: number): "ok" | "degrade" | "fallback" | "pending" {
      if (!(deltaSeconds > 0) || deltaSeconds > 1) return "pending";
      samples.push(deltaSeconds);
      if (samples.length < window) return "pending";
      const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
      samples = [];
      const fps = 1 / avg;
      if (fps < fallbackBelowFps) return "fallback";
      if (fps < degradeBelowFps) return "degrade";
      return "ok";
    },
  };
}
