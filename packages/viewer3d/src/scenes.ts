import type { RigConfig } from "./views";
import type { ModelId } from "./models/types";
import { ARM_PARTS, HUMANOID_PARTS } from "./parts";

/** Camera framing and the part ids each illustrative model offers for hotspots. */
export const MODEL_SCENES: Record<ModelId, RigConfig & { parts: readonly string[] }> = {
  humanoid: {
    target: [0, 0.95, 0],
    distance: 3.3,
    minDistance: 1.1,
    maxDistance: 6,
    parts: HUMANOID_PARTS,
  },
  "industrial-arm": {
    target: [-0.15, 0.55, 0],
    distance: 3.6,
    minDistance: 1.2,
    maxDistance: 6.5,
    parts: ARM_PARTS,
  },
};
