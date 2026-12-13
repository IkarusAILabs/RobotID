/** Camera vocabulary shared by the canvas and the page chrome. Pure: no three.js import. */
export type ViewName = "front" | "side" | "back" | "top";

export const VIEW_NAMES: readonly ViewName[] = ["front", "side", "back", "top"];

/** Direction from the target to the camera for each preset view. */
export const VIEW_DIRECTION: Record<ViewName, [number, number, number]> = {
  front: [0.25, 0.18, 1],
  side: [1, 0.15, 0.08],
  back: [-0.2, 0.22, -1],
  top: [0.15, 1.6, 0.6],
};

export interface CameraApi {
  setView(view: ViewName): void;
  focusPart(part: string): void;
  /** Orbit by a step, in radians. */
  rotate(azimuth: number, polar: number): void;
  /** Multiply the distance to the target (0.8 = zoom in). */
  zoom(factor: number): void;
  pan(dx: number, dy: number): void;
  reset(): void;
}

export interface RigConfig {
  target: [number, number, number];
  distance: number;
  minDistance: number;
  maxDistance: number;
}
