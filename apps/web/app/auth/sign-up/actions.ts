"use server";

import { cookies, headers } from "next/headers";
import { computeAgeOutcome, parseDobInput, toIsoDate, todayInLondon } from "../../../lib/age-screen";
import {
  AGE_SCREEN_HOLD_COOKIE,
  AGE_SCREEN_HOLD_SECONDS,
  AGE_SCREEN_VERSION,
  TERMS_VERSION,
  type AgeScreenState,
} from "../../../lib/age-screen-state";
import { SIGN_UP_COOKIE, readAgeScreenId, signUpCookieOptions } from "../../../lib/auth/cookies";
import { TOO_MANY_REQUESTS_MESSAGE } from "../../../lib/auth/form-state";
import { takeAgeScreen } from "../../../lib/auth/limits";
import { REGISTRATION_CLOSED_MESSAGE, loadRegistrationMode } from "../../../lib/auth/registration";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { knownVisitor } from "../../../lib/visitor-limit";

/**
 * Age-screen server action (ADR-015).
 *
 * Privacy rules enforced here:
 * - The date of birth is held only in local variables for the duration of this call.
 * - It is never logged, never put in a cookie, never returned to the browser.
 * - It is sent to exactly one place: the `record_age_screen` database function, which computes
 *   the outcome and stores the outcome only (database_design.md). It is not sent anywhere when
 *   Supabase is not configured.
 * - Nothing in the response distinguishes why someone cannot continue (no cut-off hint).
 */
export async function submitAgeScreen(
  _previous: AgeScreenState,
  formData: FormData,
): Promise<AgeScreenState> {
  const cookieStore = await cookies();
  const supabase = await createSupabaseServerClient();
  // No date of birth is processed while nobody can open an account.
  if (supabase && (await loadRegistrationMode(supabase)) === "disabled") {
    return { status: "error", formError: REGISTRATION_CLOSED_MESSAGE };
  }
  // The page hides the form during the hold, but a second tab may still show it.
  if (cookieStore.get(AGE_SCREEN_HOLD_COOKIE)?.value === "1") return { status: "not_available" };

  const parsed = parseDobInput({
    day: formData.get("dob-day"),
    month: formData.get("dob-month"),
    year: formData.get("dob-year"),
  });
  if (!parsed.ok) {
    return {
      status: "invalid",
      fieldErrors: parsed.fieldErrors,
      formError: "Check your date of birth.",
    };
  }

  const localOutcome = computeAgeOutcome(parsed.date, todayInLondon());
  if (localOutcome === "invalid") {
    return {
      status: "invalid",
      formError: "Enter a real date of birth. It cannot be in the future.",
    };
  }

  let outcome: "adult" | "under18" = localOutcome;
  let ageScreenId: string | null = null;

  if (supabase) {
    if (!takeAgeScreen(knownVisitor(await headers()))) return { status: "error", formError: TOO_MANY_REQUESTS_MESSAGE };
    const { data, error } = await supabase.rpc("record_age_screen", {
      p_date_of_birth: toIsoDate(parsed.date),
      p_screen_version: AGE_SCREEN_VERSION,
      p_terms_version: TERMS_VERSION,
    });
    if (error) {
      // Deliberately no logging of the request or the error payload: it could echo inputs.
      return { status: "error", formError: "We couldn't continue just now. Please try again later." };
    }
    // Typed rows, but read defensively: the shape is owned by supabase/ migrations.
    const rows: unknown = data;
    const row: unknown = Array.isArray(rows) ? rows[0] : rows;
    const record = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
    if (record.outcome === "passed") outcome = "adult";
    else if (record.outcome === "not_passed") outcome = "under18";
    // If the database returns an unexpected outcome, fall back to the local computation.
    ageScreenId = readAgeScreenId(typeof record.age_screen_id === "string" ? record.age_screen_id : null);
  }

  if (outcome === "under18") {
    cookieStore.set(SIGN_UP_COOKIE, "", { ...signUpCookieOptions(), maxAge: 0 });
    cookieStore.set(AGE_SCREEN_HOLD_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/auth",
      maxAge: AGE_SCREEN_HOLD_SECONDS,
    });
    return { status: "not_available" };
  }

  if (!supabase) {
    return { status: "not_configured" };
  }

  if (!ageScreenId) {
    return { status: "error", formError: "We couldn't continue just now. Please try again later." };
  }
  // Step 2 needs the passed screen's id (an opaque UUID; never the date of birth). HttpOnly,
  // path /auth, 30 minutes: the database refuses sign-up with an older screen anyway.
  cookieStore.set(SIGN_UP_COOKIE, ageScreenId, signUpCookieOptions());
  return { status: "recorded" };
}
