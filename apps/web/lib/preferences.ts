/**
 * PRF-03 display, motion and content-note preferences. Stored on the account (public.set_my_preferences) and
 * mirrored in this browser's localStorage, because public pages are static and cannot read the
 * session: PREFERENCES_BOOT_SCRIPT (in <head>) applies the mirror before first paint, and /profile refreshes it
 * from the account on each visit. Nothing here is sent anywhere.
 */
export type TextSize = "default" | "large" | "x_large";

export interface DisplayPreferences {
  reducedMotion: boolean;
  prefer2d: boolean;
  textSize: TextSize;
  /** On by default. Off folds notes to one line; it never removes them. */
  showContentNotes: boolean;
}

export const DEFAULT_PREFERENCES: DisplayPreferences = {
  reducedMotion: false,
  prefer2d: false,
  textSize: "default",
  showContentNotes: true,
};

export const PREFERENCES_KEY = "display-preferences";

export const TEXT_SIZES: readonly { value: TextSize; label: string }[] = [
  { value: "default", label: "Default" },
  { value: "large", label: "Large" },
  { value: "x_large", label: "Extra large" },
];

export function isTextSize(v: unknown): v is TextSize {
  return v === "default" || v === "large" || v === "x_large";
}

export function parsePreferences(raw: string | null): DisplayPreferences | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<DisplayPreferences>;
    return {
      reducedMotion: o.reducedMotion === true,
      prefer2d: o.prefer2d === true,
      textSize: isTextSize(o.textSize) ? o.textSize : "default",
      // Only a clear "no" folds them: a copy stored before this setting existed has no value.
      showContentNotes: o.showContentNotes !== false,
    };
  } catch {
    return null;
  }
}

/**
 * Sets the data attributes the design tokens and the 3D viewer read. Reduced motion sets
 * data-motion="reduced"; off leaves the OS preference in charge rather than forcing full motion.
 */
export function applyPreferences(root: HTMLElement, p: DisplayPreferences): void {
  if (p.reducedMotion) root.dataset.motion = "reduced";
  else delete root.dataset.motion;
  if (p.prefer2d) root.dataset.prefer2d = "true";
  else delete root.dataset.prefer2d;
  if (p.textSize !== "default") root.dataset.textSize = p.textSize;
  else delete root.dataset.textSize;
  if (!p.showContentNotes) root.dataset.contentNotes = "folded";
  else delete root.dataset.contentNotes;
}

export function storePreferences(p: DisplayPreferences): void {
  try {
    window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(p));
  } catch {
    // Storage blocked: the setting still applies to this page.
  }
  applyPreferences(document.documentElement, p);
}

export function clearStoredPreferences(): void {
  try {
    window.localStorage.removeItem(PREFERENCES_KEY);
  } catch {
    // ignore
  }
  applyPreferences(document.documentElement, DEFAULT_PREFERENCES);
}

/** True when the reader asked for 2D views instead of 3D scenes. */
export function prefers2d(): boolean {
  if (typeof document === "undefined") return false;
  if (document.documentElement.dataset.prefer2d === "true") return true;
  // The head script normally set the attribute already; read the stored copy as a fallback.
  try {
    return parsePreferences(window.localStorage.getItem(PREFERENCES_KEY))?.prefer2d === true;
  } catch {
    return false;
  }
}

/** True when the reader asked for content notes to be folded to one line. */
export function foldsContentNotes(): boolean {
  return document.documentElement.dataset.contentNotes === "folded";
}

/**
 * Inline script for <head>: applies the stored preferences before first paint, so Large text or
 * reduced motion never starts as the default and then reflows (PERF-01 CLS). Same rules as
 * parsePreferences and applyPreferences; it never throws and reads nothing else.
 */
export const PREFERENCES_BOOT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(
  PREFERENCES_KEY,
)})||"null");if(!p)return;var d=document.documentElement.dataset;if(p.reducedMotion===true)d.motion="reduced";if(p.prefer2d===true)d.prefer2d="true";if(p.textSize==="large"||p.textSize==="x_large")d.textSize=p.textSize;if(p.showContentNotes===false)d.contentNotes="folded"}catch(e){}})();`;
