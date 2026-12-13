"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  type Group,
  MathUtils,
  Vector3,
} from "three";
import { createFrameBudget, type FallbackReason } from "./capability";
import { ViewerErrorBoundary } from "./ErrorBoundary";
import { Humanoid } from "./models/Humanoid";
import { configureRenderer, DPR_LOW, DPR_RANGE, rendererOptions } from "./renderer";
import { Stage, useRadialTexture } from "./Stage";

export interface HeroCanvasProps {
  /** Play the power-on introduction (≤ 3 s). False shows the final frame at once. */
  intro: boolean;
  /** Ambient motion (dust drift, head follows the pointer). False when paused or reduced. */
  ambient: boolean;
  /** "wide" puts the robot right of centre beside the headline; "narrow" centres it. */
  layout: "wide" | "narrow";
  onIntroDone: () => void;
  onFallback: (reason: FallbackReason) => void;
  onReady?: () => void;
}

const INTRO_S = 2.8;
const TARGET = { wide: new Vector3(-0.95, 0.98, 0), narrow: new Vector3(0, 0.95, 0) };
const END = { wide: new Vector3(0.45, 1.22, 4.6), narrow: new Vector3(0.3, 1.2, 4.3) };
const START = new Vector3(0, 1.5, 9);

/**
 * The home page hero: the illustrative humanoid in the research hall. It is decorative
 * (aria-hidden); the headline, actions and a text description sit in the HTML around it.
 */
export default function HeroCanvas({
  intro,
  ambient,
  layout,
  onIntroDone,
  onFallback,
  onReady,
}: HeroCanvasProps) {
  const onError = useCallback(() => onFallback("render-error"), [onFallback]);
  return (
    <ViewerErrorBoundary onError={onError}>
      <Canvas
        frameloop={intro || ambient ? "always" : "demand"}
        dpr={DPR_RANGE}
        gl={rendererOptions()}
        camera={{
          fov: 30,
          near: 0.05,
          far: 60,
          position: intro ? START.toArray() : END[layout].toArray(),
        }}
        onCreated={({ gl }) => {
          configureRenderer(gl);
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            onFallback("context-lost");
          });
          onReady?.();
        }}
        aria-hidden="true"
        style={{ pointerEvents: "none" }}
      >
        <fog attach="fog" args={["#0a101c", 7, 16]} />
        <Stage floorRadius={3} />
        <LightColumns />
        <Director
          intro={intro}
          ambient={ambient}
          layout={layout}
          onIntroDone={onIntroDone}
          onFallback={onFallback}
        />
      </Canvas>
    </ViewerErrorBoundary>
  );
}

function Director({
  intro,
  ambient,
  layout,
  onIntroDone,
  onFallback,
}: Omit<HeroCanvasProps, "onReady">) {
  const { camera, setDpr, invalidate } = useThree();
  const head = useRef<Group>(null);
  const dust = useRef<Group>(null);
  const t = useRef(intro ? 0 : 1);
  const [glow, setGlow] = useState(intro ? 0 : 1);
  const budget = useMemo(() => createFrameBudget(), []);
  const degraded = useRef(false);
  const pointer = useRef({ x: 0, y: 0 });
  const done = useRef(!intro);

  // Skip pressed: jump to the final frame.
  useEffect(() => {
    if (!intro && !done.current) {
      done.current = true;
      t.current = 1;
      setGlow(1);
    }
    if (!intro) {
      camera.position.copy(END[layout]);
      camera.lookAt(TARGET[layout]);
      invalidate();
    }
  }, [intro, layout, camera, invalidate]);

  useEffect(() => {
    if (!ambient) return;
    const onMove = (e: PointerEvent) => {
      pointer.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: (e.clientY / window.innerHeight) * 2 - 1,
      };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [ambient]);

  useFrame((_, delta) => {
    if (intro || ambient) {
      const verdict = budget.push(delta);
      if (verdict === "degrade" && !degraded.current) {
        degraded.current = true;
        setDpr(DPR_LOW[1]);
      } else if (
        verdict === "fallback" ||
        (verdict === "degrade" && degraded.current && delta > 0.07)
      ) {
        onFallback("slow-device");
      }
    }

    if (intro && !done.current) {
      t.current = Math.min(1, t.current + delta / INTRO_S);
      const e = 1 - Math.pow(1 - t.current, 3);
      camera.position.lerpVectors(START, END[layout], e);
      camera.lookAt(TARGET[layout]);
      const g = Math.round(MathUtils.clamp((t.current - 0.35) / 0.45, 0, 1) * 8) / 8;
      if (g !== glow) setGlow(g);
      if (t.current >= 1) {
        done.current = true;
        onIntroDone();
      }
    }

    if (ambient) {
      if (dust.current) dust.current.rotation.y += delta * 0.025;
      if (head.current) {
        const yaw = MathUtils.clamp(pointer.current.x * 0.4, -0.4, 0.4);
        const pitch = MathUtils.clamp(pointer.current.y * 0.12, -0.12, 0.12);
        head.current.rotation.y = MathUtils.damp(head.current.rotation.y, yaw, 4, delta);
        head.current.rotation.x = MathUtils.damp(head.current.rotation.x, pitch, 4, delta);
      }
    }
  });

  return (
    <>
      <group rotation={[0, -0.32, 0]}>
        <Humanoid glow={glow} headRef={head} />
      </group>
      <group ref={dust}>
        <Dust />
      </group>
    </>
  );
}

/** About 220 faint motes in the hall's air. Static unless ambient motion is on. */
function Dust() {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const count = 220;
    const pos = new Float32Array(count * 3);
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      const r = 0.8 + rand() * 3.2;
      const a = rand() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = rand() * 3.2;
      pos[i * 3 + 2] = Math.sin(a) * r - 0.5;
    }
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <points geometry={geometry}>
      <pointsMaterial
        color="#9dc0f2"
        size={0.018}
        sizeAttenuation
        transparent
        opacity={0.55}
        blending={AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

const COLUMN_STOPS = [
  "rgba(127,176,238,0.35)",
  "rgba(95,208,194,0.10)",
  "rgba(10,16,28,0)",
] as const;

const COLUMNS = [
  { x: -1.6, z: -2.4, w: 0.9 },
  { x: 1.3, z: -2.8, w: 0.7 },
  { x: 0, z: -3.6, w: 1.2 },
] as const;

/** Soft vertical light behind the robot: the research hall's working lights. */
function LightColumns() {
  const tex = useRadialTexture(COLUMN_STOPS);
  return (
    <>
      {COLUMNS.map(({ x, z, w }) => (
        <mesh key={`${x}${z}`} position={[x, 1.8, z]} scale={[w, 4.2, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={tex} transparent blending={AdditiveBlending} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}
