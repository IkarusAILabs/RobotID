import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending,
  CanvasTexture,
  PMREMGenerator,
  SRGBColorSpace,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const FLOOR_STOPS = ["rgba(127,176,238,0.20)", "rgba(20,32,56,0.55)", "rgba(10,16,28,0)"] as const;
const SHADOW_STOPS = ["rgba(0,0,0,0.65)", "rgba(0,0,0,0.25)", "rgba(0,0,0,0)"] as const;

/**
 * Lighting and floor shared by every scene: a cool key light, a warm amber rim (people and
 * decisions in the palette), a generated studio environment for reflections (no network
 * request: ADR-008 keeps runtime third-party requests at zero) and a soft floor.
 */
export function Stage({
  floorRadius = 2.2,
  rings = true,
}: {
  floorRadius?: number;
  rings?: boolean;
}) {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.55;
    return () => {
      scene.environment = null;
      env.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  const floor = useRadialTexture(FLOOR_STOPS);
  const shadow = useRadialTexture(SHADOW_STOPS);

  return (
    <>
      <hemisphereLight args={["#b9cdf0", "#0a101c", 0.55]} />
      <directionalLight position={[2.5, 4, 3]} intensity={2.1} color="#dfe9ff" />
      <directionalLight position={[-3, 2.2, -2.5]} intensity={1.6} color="#f2c77a" />
      <directionalLight position={[0, 1.5, -4]} intensity={0.9} color="#5fd0c2" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[floorRadius, 64]} />
        <meshBasicMaterial map={floor} transparent depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <circleGeometry args={[0.6, 48]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
      {rings
        ? [0.75, 1.25, 1.8].map((r) => (
            <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
              <ringGeometry args={[r, r + 0.006, 128]} />
              <meshBasicMaterial
                color="#5fd0c2"
                transparent
                opacity={0.22}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          ))
        : null}
    </>
  );
}

/** A small radial-gradient texture drawn on a canvas (no image download). */
export function useRadialTexture(stops: readonly [string, string, string]): Texture | null {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, stops[0]);
    g.addColorStop(0.45, stops[1]);
    g.addColorStop(1, stops[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [stops]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}
