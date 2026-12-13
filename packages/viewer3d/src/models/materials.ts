import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Color, MeshPhysicalMaterial, MeshStandardMaterial } from "three";

/** How a part is drawn: at rest, under the pointer or selected (design_system.md §5.13.2). */
export type PartState = "rest" | "hover" | "selected";

const HOVER = new Color("#7fb0ee");
const SELECTED = new Color("#f2c77a");
const BLACK = new Color("#000000");

/**
 * Materials for one part. Each part owns its materials so highlighting one part never tints
 * another. Highlight is a soft emissive wash, not a colour change of the model.
 */
export function usePartMaterials(state: PartState) {
  const invalidate = useThree((s) => s.invalidate);
  const materials = useMemo(
    () => ({
      shell: new MeshPhysicalMaterial({
        color: "#e9edf3",
        roughness: 0.32,
        metalness: 0.05,
        clearcoat: 0.8,
        clearcoatRoughness: 0.18,
      }),
      graphite: new MeshStandardMaterial({ color: "#2a3243", roughness: 0.45, metalness: 0.65 }),
      joint: new MeshStandardMaterial({ color: "#151b27", roughness: 0.7, metalness: 0.3 }),
      accent: new MeshStandardMaterial({ color: "#3d6fae", roughness: 0.35, metalness: 0.4 }),
    }),
    [],
  );

  useEffect(() => {
    const tint = state === "selected" ? SELECTED : state === "hover" ? HOVER : BLACK;
    const intensity = state === "selected" ? 0.32 : state === "hover" ? 0.26 : 0;
    for (const m of [materials.shell, materials.graphite, materials.accent]) {
      m.emissive.copy(tint);
      m.emissiveIntensity = intensity;
    }
    invalidate();
  }, [materials, state, invalidate]);

  useEffect(
    () => () => {
      for (const m of Object.values(materials)) m.dispose();
    },
    [materials],
  );

  return materials;
}

/** Self-lit materials for one part (visor, light strips). `glow` scales them, 0–1. */
export function useGlowMaterials(glow = 1) {
  const invalidate = useThree((s) => s.invalidate);
  const materials = useMemo(
    () => ({
      visor: new MeshPhysicalMaterial({
        color: "#05080e",
        roughness: 0.08,
        metalness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      }),
      teal: new MeshStandardMaterial({
        color: "#5fd0c2",
        emissive: "#5fd0c2",
        emissiveIntensity: 1.6,
        toneMapped: false,
      }),
      amber: new MeshStandardMaterial({
        color: "#f2c77a",
        emissive: "#f2c77a",
        emissiveIntensity: 1.4,
        toneMapped: false,
      }),
      blue: new MeshStandardMaterial({
        color: "#7fb0ee",
        emissive: "#7fb0ee",
        emissiveIntensity: 1.2,
        toneMapped: false,
      }),
    }),
    [],
  );
  useEffect(() => {
    materials.teal.emissiveIntensity = 1.7 * glow;
    materials.amber.emissiveIntensity = 1.4 * glow;
    materials.blue.emissiveIntensity = 1.2 * glow;
    invalidate();
  }, [materials, glow, invalidate]);
  useEffect(
    () => () => {
      for (const m of Object.values(materials)) m.dispose();
    },
    [materials],
  );
  return materials;
}
