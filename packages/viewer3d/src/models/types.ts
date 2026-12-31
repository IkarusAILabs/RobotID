import type { ThreeEvent } from "@react-three/fiber";
import type { PartState } from "./materials";

export type ModelId =
  | "humanoid"
  | "industrial-arm"
  | "quadruped"
  | "mobile-manipulator"
  | "delivery-robot"
  | "drone"
  | "field-robot"
  | "floor-cleaner"
  | "field-implement"
  | "underwater-vehicle"
  | "planetary-rover"
  | "free-flyer"
  | "capsule-robot"
  | "personal-transporter";

export interface ModelProps {
  /** State per part id; parts not listed are at rest. */
  partStates?: Readonly<Record<string, PartState>>;
  /** Pointer handlers per part (hover highlight, click to select). Omit for a static scene. */
  onPartOver?: (part: string) => void;
  onPartOut?: (part: string) => void;
  onPartClick?: (part: string) => void;
  /** Intensity of the self-lit details, 0–1 (used by the hero's power-on intro). */
  glow?: number;
}

/** Name of the empty object that marks where a part's hotspot sits. */
export const anchorName = (part: string) => `anchor:${part}`;

export function partHandlers(part: string, props: ModelProps) {
  if (!props.onPartOver && !props.onPartClick) return {};
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      props.onPartOver?.(part);
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      props.onPartOut?.(part);
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      props.onPartClick?.(part);
    },
  };
}
