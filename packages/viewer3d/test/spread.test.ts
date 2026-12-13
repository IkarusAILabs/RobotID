import { describe, expect, it } from "vitest";
import { MARKER_SPACING, spreadMarkers, type ScreenPoint } from "../src/spread";

const gap = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(a.x - b.x, a.y - b.y);

describe("spreadMarkers", () => {
  it("leaves markers that are already apart where they are", () => {
    const pts = [
      { x: 0, y: 0, yields: false, active: true },
      { x: 100, y: 0, yields: false, active: true },
    ];
    spreadMarkers(pts);
    expect(pts[0]).toMatchObject({ x: 0, y: 0 });
    expect(pts[1]).toMatchObject({ x: 100, y: 0 });
  });

  it("moves only the far-side marker when it overlaps a near-side one", () => {
    const pts = [
      { x: 50, y: 50, yields: false, active: true },
      { x: 60, y: 50, yields: true, active: true },
    ];
    spreadMarkers(pts);
    expect(pts[0]).toMatchObject({ x: 50, y: 50 });
    expect(gap(pts[0]!, pts[1]!)).toBeGreaterThanOrEqual(MARKER_SPACING - 0.01);
  });

  it("separates coincident markers and a cluster of three", () => {
    const pts = [
      { x: 10, y: 10, yields: false, active: true },
      { x: 10, y: 10, yields: false, active: true },
      { x: 14, y: 12, yields: true, active: true },
    ];
    spreadMarkers(pts, MARKER_SPACING, 20);
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++)
        expect(gap(pts[i]!, pts[j]!)).toBeGreaterThanOrEqual(MARKER_SPACING - 0.5);
  });

  it("ignores hidden markers", () => {
    const pts = [
      { x: 0, y: 0, yields: false, active: true },
      { x: 1, y: 0, yields: false, active: false },
    ];
    spreadMarkers(pts);
    expect(pts[1]).toMatchObject({ x: 1, y: 0 });
  });
});
