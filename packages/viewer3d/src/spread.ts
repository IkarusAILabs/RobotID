// Keeps projected hotspot markers apart so no two targets overlap on screen (WCAG 2.2 SC 2.5.8).
// The anchor itself never moves; only the marker drawn for it is nudged, and a marker on the far
// side of the model yields before one on the near side.

export interface ScreenPoint {
  x: number;
  y: number;
  /** Far-side markers move first. */
  yields: boolean;
  /** Off-screen markers are hidden and take no part. */
  active: boolean;
}

/** Marker diameter (30px) plus a gap, in CSS pixels. */
export const MARKER_SPACING = 36;

export function spreadMarkers(points: ScreenPoint[], spacing = MARKER_SPACING, passes = 6): void {
  for (let pass = 0; pass < passes; pass++) {
    let moved = false;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      if (!a?.active) continue;
      for (let j = i + 1; j < points.length; j++) {
        const b = points[j];
        if (!b?.active) continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= spacing) continue;
        if (d < 0.001) {
          // Coincident: separate along a fixed direction so the result is deterministic.
          dx = 1;
          dy = 0;
          d = 1;
        }
        const push = spacing - d;
        const ux = dx / d;
        const uy = dy / d;
        if (a.yields === b.yields) {
          a.x -= (ux * push) / 2;
          a.y -= (uy * push) / 2;
          b.x += (ux * push) / 2;
          b.y += (uy * push) / 2;
        } else if (b.yields) {
          b.x += ux * push;
          b.y += uy * push;
        } else {
          a.x -= ux * push;
          a.y -= uy * push;
        }
        moved = true;
      }
    }
    if (!moved) return;
  }
}
