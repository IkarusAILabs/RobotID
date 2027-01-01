import { AGE_SCREEN_HOLD_COOKIE, AGE_SCREEN_HOLD_SECONDS } from "./age-screen-state";
import { NEXT_COOKIE, NEXT_COOKIE_MAX_AGE, SIGN_UP_COOKIE, SIGN_UP_COOKIE_MAX_AGE } from "./auth/cookies";
import { PREFERENCES_KEY } from "./preferences";
import { GUIDE_PROGRESS_KEY } from "./studio/guide-storage";

/**
 * Everything the site keeps in a visitor's browser, for /cookies. Names and durations come from
 * the code that sets them. It states facts only: whether an item needs consent is a legal question
 * and is not answered here. Add an entry with any new cookie or storage key.
 */
export interface StorageItem {
  name: string;
  kind: "Cookie" | "Local storage" | "Session storage";
  when: string;
  purpose: string;
  holds: string;
  duration: string;
  remove: string;
}

/** True when /cookies lists this name. Supabase fills in the "…" and may number the parts of a cookie. */
export function isListedStorage(kind: StorageItem["kind"], name: string): boolean {
  return BROWSER_STORAGE.some((s) => {
    if (s.kind !== kind) return false;
    const [start = "", end] = s.name.split("…");
    if (end === undefined) return s.name === name;
    const whole = name.replace(/\.\d+$/, "");
    return whole.length > start.length + end.length && whole.startsWith(start) && whole.endsWith(end);
  });
}

const minutes = (seconds: number) => `${seconds / 60} minutes`;

/** The hero animation's key (components/home/HeroStage.tsx). */
export const INTRO_KEY = "hero-intro-seen";

export const BROWSER_STORAGE: readonly StorageItem[] = [
  {
    name: "sb-…-auth-token",
    kind: "Cookie",
    when: "When you sign in",
    purpose: "Keeps you signed in. It may be split into several numbered cookies.",
    holds: "Your sign-in tokens and basic account details, including your email address",
    duration: "Up to 400 days, renewed while you use the site",
    remove: "Sign out",
  },
  {
    // auth-js writes `-code-verifier`, `-flows-code-verifier` and one `-flow-<id>-code-verifier` per request.
    name: "sb-…-code-verifier",
    kind: "Cookie",
    when: "When you ask for a sign-in code",
    purpose:
      "Checks that a sign-in link is opened in the browser that asked for it. There is one for each of your last five requests, one for the latest, and a list of them.",
    holds: "Random values",
    duration: "Until you sign out, or up to 400 days. Using a link removes the one it needed",
    remove: "Sign out, or clear this site's cookies in your browser",
  },
  {
    name: SIGN_UP_COOKIE,
    kind: "Cookie",
    when: "When you pass the date-of-birth step",
    purpose: "Connects the date-of-birth step to the next step of creating an account.",
    holds: "A random reference. Never your date of birth",
    duration: minutes(SIGN_UP_COOKIE_MAX_AGE),
    remove: "Finish or restart creating your account",
  },
  {
    name: AGE_SCREEN_HOLD_COOKIE,
    kind: "Cookie",
    when: "When we cannot create an account after the date-of-birth step",
    purpose: "Stops the step from being repeated straight away.",
    holds: "The number 1. No date and nothing that identifies you",
    duration: `${AGE_SCREEN_HOLD_SECONDS / 3600} hours`,
    remove: "It expires by itself",
  },
  {
    name: NEXT_COOKIE,
    kind: "Cookie",
    when: "When you ask for a sign-in code",
    purpose: "Remembers which page to open after you use a sign-in link.",
    holds: "The address of a page on this site",
    duration: minutes(NEXT_COOKIE_MAX_AGE),
    remove: "Sign in, or let it expire",
  },
  {
    name: PREFERENCES_KEY,
    kind: "Local storage",
    when: "When you open your profile",
    purpose: "Applies your motion, 2D, text size and content note settings before a page appears.",
    holds: "Those four settings",
    duration: "Until you sign out",
    remove: "Sign out",
  },
  {
    name: INTRO_KEY,
    kind: "Session storage",
    when: "When the opening animation on the home page has played",
    purpose: "Avoids playing it again in the same tab.",
    holds: "The number 1",
    duration: "Until you close the tab",
    remove: "Close the tab",
  },
  {
    name: GUIDE_PROGRESS_KEY,
    kind: "Local storage",
    when: "When staff tick off steps in the staff guide",
    purpose: "Remembers their place in the guide.",
    holds: "The steps that are done",
    duration: "Until they sign out",
    remove: "Sign out",
  },
];
