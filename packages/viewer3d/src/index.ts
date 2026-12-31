/**
 * Pure entry: capability checks, vocabularies and framing. The canvases are separate entries
 * ("@platform/viewer3d/hero", "@platform/viewer3d/explorer") so three.js loads only when a page
 * lazily imports one of them.
 */
export {
  FALLBACK_REASSURANCE,
  FALLBACK_TEXT,
  createFrameBudget,
  hasWebGL2,
  readsReducedMotion,
  readsSaveData,
} from "./capability";
export type { FallbackReason } from "./capability";
export { VIEW_NAMES } from "./views";
export type { CameraApi, RigConfig, ViewName } from "./views";
export type { ModelId } from "./models/types";
export {
  ARM_PARTS,
  CAPSULE_ROBOT_PARTS,
  DELIVERY_ROBOT_PARTS,
  DRONE_PARTS,
  FIELD_IMPLEMENT_PARTS,
  FIELD_ROBOT_PARTS,
  FLOOR_CLEANER_PARTS,
  FREE_FLYER_PARTS,
  HUMANOID_PARTS,
  MOBILE_MANIPULATOR_PARTS,
  PERSONAL_TRANSPORTER_PARTS,
  PLANETARY_ROVER_PARTS,
  QUADRUPED_PARTS,
  UNDERWATER_VEHICLE_PARTS,
} from "./parts";
export { MODEL_SCENES } from "./scenes";
