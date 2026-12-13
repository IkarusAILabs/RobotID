import { ACESFilmicToneMapping, SRGBColorSpace, type WebGLRendererParameters } from "three";

/**
 * The one place renderer settings live (ADR-007: a later WebGPU or R3F v10 migration touches
 * one module). WebGL 2 only, no preserveDrawingBuffer, power preference left to the browser
 * unless the scene asks for low power.
 */
export function rendererOptions(lowPower = false): WebGLRendererParameters {
  return {
    antialias: true,
    alpha: true,
    powerPreference: lowPower ? "low-power" : "default",
    failIfMajorPerformanceCaveat: true,
  };
}

/** Applied once the renderer exists. */
export function configureRenderer(gl: {
  toneMapping: number;
  toneMappingExposure: number;
  outputColorSpace: string;
}) {
  gl.toneMapping = ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.05;
  gl.outputColorSpace = SRGBColorSpace;
}

/** Pixel-ratio range: crisp on high-density screens, capped to protect mobile GPUs. */
export const DPR_RANGE: [number, number] = [1, 1.75];
export const DPR_LOW: [number, number] = [0.75, 1];
