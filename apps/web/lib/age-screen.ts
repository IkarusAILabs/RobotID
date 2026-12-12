/**
 * Age-screen outcome (ADR-015; database_design.md `account.record_age_screen`).
 *
 * Pure functions only: no I/O, no logging. The date of birth passed in is used to compute an
 * outcome and is then discarded by the caller. Nothing here stores, logs or returns the date.
 *
 * The rules mirror the database function so the web layer and the record agree:
 *   - not a real calendar date            -> "invalid"  (inline validation, not a refusal)
 *   - in the future                       -> "invalid"
 *   - more than 120 years ago             -> "invalid"  (implausible)
 *   - on or before (today - 18 years)     -> "adult"
 *   - otherwise                           -> "under18"
 * "today - N years" follows Postgres `date - interval 'N years'`: 29 February maps to
 * 28 February in non-leap years, so someone born on 29 February reaches 18 on 1 March of a
 * non-leap year (and on 29 February in a leap year).
 * "Today" is the calendar date in Europe/London, as in the database function.
 */

import { z } from "zod";

export type AgeOutcome = "adult" | "under18" | "invalid";

export interface CalendarDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

/** Minimum age for an account. Used server-side only; never shown to the visitor. */
const ADULT_AGE = 18;
const MAX_PLAUSIBLE_AGE = 120;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function isValidCalendarDate(d: CalendarDate): boolean {
  return (
    Number.isInteger(d.year) &&
    Number.isInteger(d.month) &&
    Number.isInteger(d.day) &&
    d.year >= 1 &&
    d.year <= 9999 &&
    d.month >= 1 &&
    d.month <= 12 &&
    d.day >= 1 &&
    d.day <= daysInMonth(d.year, d.month)
  );
}

/** Negative if a < b, 0 if equal, positive if a > b. */
export function compareDates(a: CalendarDate, b: CalendarDate): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

/** `date - interval 'N years'` with Postgres month-end clamping (29 Feb -> 28 Feb). */
export function subtractYears(d: CalendarDate, years: number): CalendarDate {
  const year = d.year - years;
  return { year, month: d.month, day: Math.min(d.day, daysInMonth(year, d.month)) };
}

/** Today's calendar date in Europe/London. */
export function todayInLondon(now: Date = new Date()): CalendarDate {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: "year" | "month" | "day") =>
    Number(parts.find((p) => p.type === type)?.value ?? Number.NaN);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export function computeAgeOutcome(dob: CalendarDate, today: CalendarDate): AgeOutcome {
  if (!isValidCalendarDate(dob) || !isValidCalendarDate(today)) return "invalid";
  if (compareDates(dob, today) > 0) return "invalid";
  if (compareDates(dob, subtractYears(today, MAX_PLAUSIBLE_AGE)) < 0) return "invalid";
  return compareDates(dob, subtractYears(today, ADULT_AGE)) <= 0 ? "adult" : "under18";
}

/** ISO `YYYY-MM-DD` for passing to the database function. Never logged. */
export function toIsoDate(d: CalendarDate): string {
  const pad = (n: number, w: number) => String(n).padStart(w, "0");
  return `${pad(d.year, 4)}-${pad(d.month, 2)}-${pad(d.day, 2)}`;
}

/**
 * Form input schema: three separate numeric fields (design_system.md §5.24).
 * Messages are neutral and never mention an age threshold.
 */
export const dobFormSchema = z.object({
  day: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, { message: "Enter the day as a number, for example 7" }),
  month: z
    .string()
    .trim()
    .regex(/^\d{1,2}$/, { message: "Enter the month as a number from 1 to 12" }),
  year: z
    .string()
    .trim()
    .regex(/^\d{4}$/, { message: "Enter the year as four digits, for example 1990" }),
});

export type DobFieldName = "day" | "month" | "year";

export type DobParseResult =
  | { ok: true; date: CalendarDate }
  | { ok: false; fieldErrors: Partial<Record<DobFieldName, string>> };

/** Parse raw form values. Returns field errors for malformed input; does not judge age. */
export function parseDobInput(raw: { day: unknown; month: unknown; year: unknown }): DobParseResult {
  const result = dobFormSchema.safeParse({
    day: typeof raw.day === "string" ? raw.day : "",
    month: typeof raw.month === "string" ? raw.month : "",
    year: typeof raw.year === "string" ? raw.year : "",
  });
  if (!result.success) {
    const fieldErrors: Partial<Record<DobFieldName, string>> = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if ((key === "day" || key === "month" || key === "year") && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { ok: false, fieldErrors };
  }
  return {
    ok: true,
    date: {
      day: Number(result.data.day),
      month: Number(result.data.month),
      year: Number(result.data.year),
    },
  };
}
