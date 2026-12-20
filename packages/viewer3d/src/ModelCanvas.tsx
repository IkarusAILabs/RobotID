"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Box3, Mesh, Vector3, type Material, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { CameraRig } from "./CameraRig";
import type { FallbackReason } from "./capability";
import { ViewerErrorBoundary } from "./ErrorBoundary";
import { configureRenderer, DPR_RANGE, rendererOptions } from "./renderer";
import { Stage } from "./Stage";
import type { CameraApi, RigConfig } from "./views";

export interface ModelCanvasProps {
  /** Address of a reviewed, published GLB (same-origin or the project's storage origin). */
  url: string;
  reducedMotion: boolean;
  onFallback: (reason: FallbackReason) => void;
  onReady?: () => void;
}

/**
 * Shows one licensed model of a real robot: orbit, zoom and pan on the shared stage, rendered
 * on demand. The file is converted ahead of time to sit on the floor, Y up, in metres; it has
 * no hotspots, because a hotspot exists only where a published claim does.
 */
export default function ModelCanvas({ url, reducedMotion, onFallback, onReady }: ModelCanvasProps) {
  const apiRef = useRef<CameraApi>(null);
  return (
    <ViewerErrorBoundary onError={() => onFallback("render-error")}>
      <Canvas
        frameloop="demand"
        dpr={DPR_RANGE}
        gl={rendererOptions()}
        camera={{ fov: 34, near: 0.05, far: 60, position: [0, 1.2, 4] }}
        onCreated={({ gl }) => {
          configureRenderer(gl);
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            onFallback("context-lost");
          });
        }}
        style={{ cursor: "grab", touchAction: "none" }}
        aria-hidden="true"
      >
        <LoadedModel
          url={url}
          reducedMotion={reducedMotion}
          apiRef={apiRef}
          onFallback={onFallback}
          {...(onReady ? { onReady } : {})}
        />
      </Canvas>
    </ViewerErrorBoundary>
  );
}

function LoadedModel({
  url,
  reducedMotion,
  apiRef,
  onFallback,
  onReady,
}: {
  url: string;
  reducedMotion: boolean;
  apiRef: RefObject<CameraApi | null>;
  onFallback: (reason: FallbackReason) => void;
  onReady?: () => void;
}) {
  const { invalidate } = useThree();
  const [root, setRoot] = useState<Object3D | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loaded: Object3D | null = null;
    new GLTFLoader()
      .loadAsync(url)
      .then((gltf) => {
        if (cancelled) return;
        loaded = gltf.scene;
        gltf.scene.traverse((o) => {
          if (o instanceof Mesh && !o.geometry.getAttribute("normal")) {
            for (const m of ([] as Material[]).concat(o.material as Material | Material[])) {
              (m as Material & { flatShading?: boolean }).flatShading = true;
              m.needsUpdate = true;
            }
          }
        });
        setRoot(gltf.scene);
        invalidate();
        onReady?.();
      })
      .catch(() => {
        if (!cancelled) onFallback("render-error");
      });
    return () => {
      cancelled = true;
      loaded?.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          for (const m of ([] as Material[]).concat(o.material as Material | Material[])) m.dispose();
        }
      });
    };
  }, [url, invalidate]);

  const rig = useMemo<RigConfig | null>(() => (root ? frame(root) : null), [root]);
  const floor = rig ? Math.max(1.4, rig.distance * 0.55) : 2.2;

  return (
    <>
      <Stage floorRadius={floor} />
      {root ? <primitive object={root} /> : null}
      {rig ? <CameraRig key={url} config={rig} reducedMotion={reducedMotion} apiRef={apiRef} /> : null}
    </>
  );
}

/** Frames the whole model from the front, whatever its size. */
export function frame(root: Object3D): RigConfig {
  const box = new Box3().setFromObject(root);
  const size = box.getSize(new Vector3());
  const center = box.getCenter(new Vector3());
  const extent = Math.max(size.x, size.y, size.z, 0.2);
  const distance = extent * 2.1;
  return {
    target: [center.x, center.y, center.z],
    distance,
    minDistance: extent * 0.6,
    maxDistance: extent * 5,
  };
}
