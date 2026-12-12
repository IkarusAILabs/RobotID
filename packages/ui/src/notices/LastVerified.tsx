import { Glyph } from "../labels/glyphs";

export interface LastVerifiedProps {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  /** "claim" (inline) or "profile" (header, can show next check). */
  variant?: "claim" | "profile";
  /** Profile variant: next scheduled check, e.g. "2027-05". Shown as "Next check due by …". */
  nextCheckDue?: string;
  /** Shows the neutral "Due for re-verification" chip (never red or yellow). */
  dueForReverification?: boolean;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Long-form British date for screen readers, e.g. "2 November 2026". Null if not a valid ISO date. */
export function formatLongDate(iso: string): string | null {
  const m = ISO_DATE.exec(iso);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return null;
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/**
 * Last-verified stamp (design_system.md §5.4). ISO date shown in mono; the long form is
 * what screen readers hear. Never says "live" or "real-time".
 */
export function LastVerified({ date, variant = "claim", nextCheckDue, dueForReverification }: LastVerifiedProps) {
  const longDate = formatLongDate(date);
  return (
    <span className="ds-last-verified" data-variant={variant}>
      <Glyph name="calendar-check" />
      <span>
        Last verified{" "}
        {longDate ? (
          <time dateTime={date}>
            <span aria-hidden="true">{date}</span>
            <span className="ds-sr-only">{longDate}</span>
          </time>
        ) : (
          <span>date not recorded</span>
        )}
      </span>
      {variant === "profile" && nextCheckDue ? <span>· Next check due by {nextCheckDue}</span> : null}
      {dueForReverification ? (
        <span className="ds-last-verified__due">
          <Glyph name="clock-rotate" />
          Due for re-verification
        </span>
      ) : null}
    </span>
  );
}
