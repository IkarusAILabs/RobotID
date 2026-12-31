import { describe, expect, it } from "vitest";
import { findConflicts } from "./conflicts";
import type { ProfileClaim } from "./snapshot";

let n = 0;
const claim = (property: string, value: string, unit: string | null = null): ProfileClaim =>
  ({ id: `c${++n}`, property, value, unit }) as ProfileClaim;

const conflicting = (property: string, values: string[], unit: string | null = null) =>
  findConflicts(values.map((v) => claim(property, v, unit))).length === 1;

describe("findConflicts (CAT-05)", () => {
  it("keeps every claim about a measurement whose values differ, in the profile's order", () => {
    const claims = [
      claim("mass_kg", "30 kg"),
      claim("payload_kg", "14 kg"),
      claim("payload_kg", "20.43 kg"),
      claim("payload_kg", "14 kg"),
    ];
    const found = findConflicts(claims);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ property: "payload_kg", label: "Payload" });
    expect(found[0]?.claims).toEqual(claims.slice(1));
  });

  it("does not call the same value in other words or units a conflict", () => {
    expect(conflicting("payload_kg", ["12 kg", "up to 12.0 kilograms"])).toBe(false);
    expect(conflicting("payload_kg", ["12 kg", "26 lb"])).toBe(false);
    expect(conflicting("payload_kg", ["12 kg (26 lb)", "12"], "kg")).toBe(false);
    expect(conflicting("height_m", ["1.32 m", "132 cm"])).toBe(false);
    expect(conflicting("top_speed_m_s", ["2 m/s", "7.2 km/h"])).toBe(false);
    expect(conflicting("mass_kg", ["1,200 kg", "1200 kg"])).toBe(false);
    expect(conflicting("battery_life_h", ["2 to 4 h", "2–4 hours"])).toBe(false);
    expect(conflicting("battery_life_h", ["90 minutes", "1.5 h"])).toBe(false);
  });

  it("reads a count without units", () => {
    expect(conflicting("degrees_of_freedom", ["23", "23 in total"])).toBe(false);
  });

  it("shows small differences in one unit, and different ranges", () => {
    expect(conflicting("mass_kg", ["30 kg", "30.5 kg"])).toBe(true);
    expect(conflicting("mass_kg", ["30 kg", "30.5 kilograms"])).toBe(true);
    expect(conflicting("battery_life_h", ["2 h", "2 to 4 h"])).toBe(true);
    expect(conflicting("degrees_of_freedom", ["23", "29 joints"])).toBe(true);
  });

  it("shows values as different when it cannot tell that they agree", () => {
    expect(conflicting("payload_kg", ["12 kg", "about a person's weight"])).toBe(true);
    expect(conflicting("payload_kg", ["12 kg", "12 kg, 20 kg at its peak"])).toBe(true);
  });

  it("compares other properties only when they are measured in a known unit", () => {
    expect(conflicting("reach_mm", ["850 mm", "900 mm"], "mm")).toBe(true);
    expect(conflicting("sensor", ["Depth camera", "3D LiDAR"])).toBe(false);
  });

  it("never treats two capabilities, uses or limitations as a disagreement", () => {
    for (const property of ["capability", "deployment", "limitation", "software", "safety_standard", "developer"]) {
      expect(conflicting(property, ["Lifts 10 kg", "Lifts 20 kg"], "kg")).toBe(false);
    }
  });
});
