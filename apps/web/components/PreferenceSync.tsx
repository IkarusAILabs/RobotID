"use client";

import { useEffect } from "react";
import { applyPreferences, parsePreferences, PREFERENCES_KEY } from "../lib/preferences";

/** Applies the reader's saved display preferences (PRF-03) to <html> on every page. */
export function PreferenceSync() {
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(PREFERENCES_KEY);
    } catch {
      raw = null;
    }
    const p = parsePreferences(raw);
    if (p) applyPreferences(document.documentElement, p);
  }, []);
  return null;
}
