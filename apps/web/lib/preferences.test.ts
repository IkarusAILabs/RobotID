// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  applyPreferences,
  clearStoredPreferences,
  DEFAULT_PREFERENCES,
  foldsContentNotes,
  parsePreferences,
  prefers2d,
  PREFERENCES_BOOT_SCRIPT,
  PREFERENCES_KEY,
  storePreferences,
} from "./preferences";

describe("display preferences", () => {
  beforeEach(() => {
    window.localStorage.clear();
    applyPreferences(document.documentElement, DEFAULT_PREFERENCES);
  });

  it("parses stored JSON and falls back on bad values", () => {
    expect(parsePreferences(null)).toBeNull();
    expect(parsePreferences("not json")).toBeNull();
    expect(parsePreferences('{"reducedMotion":true,"prefer2d":"yes","textSize":"huge"}')).toEqual({
      reducedMotion: true,
      prefer2d: false,
      textSize: "default",
      showContentNotes: true,
    });
    expect(parsePreferences('{"showContentNotes":false}')?.showContentNotes).toBe(false);
  });

  it("sets and clears the html data attributes", () => {
    const root = document.documentElement;
    applyPreferences(root, { reducedMotion: true, prefer2d: true, textSize: "x_large", showContentNotes: false });
    expect(root.dataset.contentNotes).toBe("folded");
    expect(foldsContentNotes()).toBe(true);
    expect(root.dataset.motion).toBe("reduced");
    expect(root.dataset.prefer2d).toBe("true");
    expect(root.dataset.textSize).toBe("x_large");
    applyPreferences(root, DEFAULT_PREFERENCES);
    expect(foldsContentNotes()).toBe(false);
    expect(root.dataset.motion).toBeUndefined();
    expect(root.dataset.prefer2d).toBeUndefined();
    expect(root.dataset.textSize).toBeUndefined();
  });

  it("stores, reads prefer-2D from storage, and forgets on clear", () => {
    storePreferences({ ...DEFAULT_PREFERENCES, prefer2d: true, textSize: "large" });
    expect(parsePreferences(window.localStorage.getItem(PREFERENCES_KEY))?.textSize).toBe("large");
    delete document.documentElement.dataset.prefer2d;
    expect(prefers2d()).toBe(true);
    clearStoredPreferences();
    expect(window.localStorage.getItem(PREFERENCES_KEY)).toBeNull();
    expect(prefers2d()).toBe(false);
  });
});

describe("head boot script", () => {
  it("applies stored preferences like applyPreferences and ignores bad values", () => {
    const root = document.documentElement;
    applyPreferences(root, DEFAULT_PREFERENCES);
    window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ reducedMotion: true, prefer2d: true, textSize: "large" }));
    new Function(PREFERENCES_BOOT_SCRIPT)();
    expect(root.dataset.motion).toBe("reduced");
    expect(root.dataset.prefer2d).toBe("true");
    expect(root.dataset.textSize).toBe("large");
    expect(root.dataset.contentNotes).toBeUndefined();
    window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ showContentNotes: false }));
    new Function(PREFERENCES_BOOT_SCRIPT)();
    expect(root.dataset.contentNotes).toBe("folded");
    applyPreferences(root, DEFAULT_PREFERENCES);
    window.localStorage.setItem(PREFERENCES_KEY, '{"textSize":"huge"');
    expect(() => new Function(PREFERENCES_BOOT_SCRIPT)()).not.toThrow();
    expect(root.dataset.textSize).toBeUndefined();
  });
});
