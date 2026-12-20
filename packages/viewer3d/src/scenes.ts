import type { RigConfig } from "./views";
import type { ModelId } from "./models/types";
import {
  ARM_PARTS,
  DELIVERY_ROBOT_PARTS,
  DRONE_PARTS,
  FIELD_IMPLEMENT_PARTS,
  FIELD_ROBOT_PARTS,
  FLOOR_CLEANER_PARTS,
  HUMANOID_PARTS,
  MOBILE_MANIPULATOR_PARTS,
  QUADRUPED_PARTS,
} from "./parts";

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
  quadruped: {
    target: [0, 0.45, 0],
    distance: 2.9,
    minDistance: 1,
    maxDistance: 5.5,
    parts: QUADRUPED_PARTS,
  },
  "mobile-manipulator": {
    target: [0.15, 0.75, 0],
    distance: 3.8,
    minDistance: 1.3,
    maxDistance: 6.5,
    parts: MOBILE_MANIPULATOR_PARTS,
  },
  "delivery-robot": {
    target: [0, 0.4, 0],
    distance: 2.4,
    minDistance: 0.9,
    maxDistance: 5,
    parts: DELIVERY_ROBOT_PARTS,
  },
  drone: {
    target: [0, 0.33, 0],
    distance: 2.6,
    minDistance: 0.9,
    maxDistance: 5,
    parts: DRONE_PARTS,
  },
  "field-robot": {
    target: [0, 0.3, 0],
    distance: 2.5,
    minDistance: 0.9,
    maxDistance: 5,
    parts: FIELD_ROBOT_PARTS,
  },
  "floor-cleaner": {
    target: [-0.02, 0.12, 0],
    distance: 1.5,
    minDistance: 0.6,
    maxDistance: 3.5,
    parts: FLOOR_CLEANER_PARTS,
  },
  "field-implement": {
    target: [0.05, 0.4, 0],
    distance: 3.6,
    minDistance: 1.3,
    maxDistance: 6.5,
    parts: FIELD_IMPLEMENT_PARTS,
  },
};
