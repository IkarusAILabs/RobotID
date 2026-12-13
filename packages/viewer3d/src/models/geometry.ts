import { useEffect, useMemo } from "react";
import type { BufferGeometry } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** A rounded box, created once per size and disposed with the component. */
export function useRoundedBox(
  w: number,
  h: number,
  d: number,
  radius: number,
  segments = 4,
): BufferGeometry {
  const geometry = useMemo(
    () => new RoundedBoxGeometry(w, h, d, segments, radius),
    [w, h, d, radius, segments],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}
