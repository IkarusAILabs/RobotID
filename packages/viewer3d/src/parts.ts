/** Part ids of the illustrative models, in hotspot order. Pure data: no three.js import. */
export const HUMANOID_PARTS = [
  "head",
  "arms",
  "legs",
  "processing",
  "communication",
  "interface",
] as const;
export const ARM_PARTS = ["base", "joints", "wrist", "gripper", "controller", "safety"] as const;
export const QUADRUPED_PARTS = ["body", "legs", "sensors", "payload", "operator"] as const;
export const MOBILE_MANIPULATOR_PARTS = ["base", "mast", "arm", "gripper", "perception"] as const;
export const DELIVERY_ROBOT_PARTS = [
  "wheels",
  "cargo",
  "sensors",
  "visibility",
  "connectivity",
] as const;
