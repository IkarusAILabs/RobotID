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
