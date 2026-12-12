import { describe, expect, it } from "vitest";
import {
  computeAgeOutcome,
  parseDobInput,
  subtractYears,
  toIsoDate,
  todayInLondon,
  type CalendarDate,
} from "./age-screen";

const d = (year: number, month: number, day: number): CalendarDate => ({ year, month, day });

describe("computeAgeOutcome: 18th birthday boundary", () => {
  const today = d(2026, 12, 10);

  it("is adult when the 18th birthday is exactly today", () => {
    expect(computeAgeOutcome(d(2008, 12, 10), today)).toBe("adult");
  });

  it("is under18 the day before the 18th birthday", () => {
    expect(computeAgeOutcome(d(2008, 12, 11), today)).toBe("under18");
  });

  it("is adult the day after the 18th birthday", () => {
    expect(computeAgeOutcome(d(2008, 12, 9), today)).toBe("adult");
  });

  it("is under18 for a young child and adult for an older adult", () => {
    expect(computeAgeOutcome(d(2020, 1, 1), today)).toBe("under18");
    expect(computeAgeOutcome(d(1970, 6, 15), today)).toBe("adult");
  });

  it("handles month boundaries (birthday later this month vs earlier)", () => {
    expect(computeAgeOutcome(d(2008, 12, 31), today)).toBe("under18");
    expect(computeAgeOutcome(d(2008, 11, 30), today)).toBe("adult");
    expect(computeAgeOutcome(d(2009, 1, 1), today)).toBe("under18");
  });
});

describe("computeAgeOutcome: leap-day birthdays", () => {
  const born = d(2008, 2, 29);

  it("is under18 on 28 February of the non-leap 18th year", () => {
    expect(computeAgeOutcome(born, d(2026, 2, 28))).toBe("under18");
  });

  it("is adult on 1 March of the non-leap 18th year", () => {
    expect(computeAgeOutcome(born, d(2026, 3, 1))).toBe("adult");
  });

  it("compares correctly when today is 29 February", () => {
    // 18 is not a multiple of 4, so a leap-day birthday never has a leap 18th birthday;
    // this checks the clamped threshold (29 Feb 2028 - 18 years = 28 Feb 2010).
    expect(computeAgeOutcome(d(2010, 2, 28), d(2028, 2, 29))).toBe("adult");
    expect(computeAgeOutcome(d(2010, 3, 1), d(2028, 2, 29))).toBe("under18");
  });

  it("clamps 29 February when subtracting years, like Postgres", () => {
    expect(subtractYears(d(2028, 2, 29), 18)).toEqual(d(2010, 2, 28));
    expect(subtractYears(d(2024, 2, 29), 4)).toEqual(d(2020, 2, 29));
  });

  it("treats 29 February in a non-leap year as invalid", () => {
    expect(computeAgeOutcome(d(2007, 2, 29), d(2026, 12, 10))).toBe("invalid");
  });
});

describe("computeAgeOutcome: invalid and implausible input", () => {
  const today = d(2026, 12, 10);

  it("rejects future dates", () => {
    expect(computeAgeOutcome(d(2026, 12, 11), today)).toBe("invalid");
    expect(computeAgeOutcome(d(2030, 1, 1), today)).toBe("invalid");
  });

  it("accepts today as a (very young) date of birth: under18, not invalid", () => {
    expect(computeAgeOutcome(d(2026, 12, 10), today)).toBe("under18");
  });

  it("rejects impossible calendar dates", () => {
    expect(computeAgeOutcome(d(1990, 13, 1), today)).toBe("invalid");
    expect(computeAgeOutcome(d(1990, 0, 1), today)).toBe("invalid");
    expect(computeAgeOutcome(d(1990, 4, 31), today)).toBe("invalid");
    expect(computeAgeOutcome(d(1990, 1, 0), today)).toBe("invalid");
    expect(computeAgeOutcome(d(1990.5, 1, 1), today)).toBe("invalid");
    expect(computeAgeOutcome(d(Number.NaN, 1, 1), today)).toBe("invalid");
  });

  it("rejects ages over 120 but accepts exactly 120", () => {
    expect(computeAgeOutcome(d(1906, 12, 10), today)).toBe("adult");
    expect(computeAgeOutcome(d(1906, 12, 9), today)).toBe("invalid");
  });
});

describe("parseDobInput", () => {
  it("parses three numeric fields, trimming whitespace", () => {
    expect(parseDobInput({ day: " 7 ", month: "3", year: "1990" })).toEqual({
      ok: true,
      date: d(1990, 3, 7),
    });
  });

  it("returns neutral field errors for malformed input", () => {
    const result = parseDobInput({ day: "", month: "March", year: "90" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.fieldErrors).sort()).toEqual(["day", "month", "year"]);
      for (const message of Object.values(result.fieldErrors)) {
        expect(message).not.toMatch(/18|adult|old enough|under/i);
      }
    }
  });

  it("treats missing or non-string values as empty", () => {
    const result = parseDobInput({ day: null, month: undefined, year: 1990 });
    expect(result.ok).toBe(false);
  });
});

describe("helpers", () => {
  it("formats ISO dates with padding", () => {
    expect(toIsoDate(d(1990, 3, 7))).toBe("1990-03-07");
  });

  it("computes today's date in Europe/London across the UTC midnight boundary", () => {
    // 23:30 UTC on 30 June is 00:30 BST on 1 July in London.
    expect(todayInLondon(new Date(Date.UTC(2026, 5, 30, 23, 30)))).toEqual(d(2026, 7, 1));
    // In winter London is on UTC.
    expect(todayInLondon(new Date(Date.UTC(2026, 11, 10, 23, 30)))).toEqual(d(2026, 12, 10));
  });
});
