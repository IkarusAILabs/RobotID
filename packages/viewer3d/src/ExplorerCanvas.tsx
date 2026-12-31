"use client";

import { Canvas } from "@react-three/fiber";
import { useCallback, useMemo, type Ref } from "react";
import { CameraRig, HotspotProjector } from "./CameraRig";
import type { CameraApi } from "./views";
import type { FallbackReason } from "./capability";
import { ViewerErrorBoundary } from "./ErrorBoundary";
import type { PartState } from "./models/materials";
import { Humanoid } from "./models/Humanoid";
import { IndustrialArm } from "./models/IndustrialArm";
import { DeliveryRobot } from "./models/DeliveryRobot";
import { Drone } from "./models/Drone";
import { FieldImplement } from "./models/FieldImplement";
import { FieldRobot } from "./models/FieldRobot";
import { FloorCleaner } from "./models/FloorCleaner";
import { MobileManipulator } from "./models/MobileManipulator";
import { Quadruped } from "./models/Quadruped";
import { UnderwaterVehicle } from "./models/UnderwaterVehicle";
import { PlanetaryRover } from "./models/PlanetaryRover";
import { FreeFlyer } from "./models/FreeFlyer";
import { CapsuleRobot } from "./models/CapsuleRobot";
import { PersonalTransporter } from "./models/PersonalTransporter";
import type { ModelId, ModelProps } from "./models/types";
import { configureRenderer, DPR_RANGE, rendererOptions } from "./renderer";
import { MODEL_SCENES } from "./scenes";
import { Stage } from "./Stage";

export interface ExplorerCanvasProps {
  model: ModelId;
  selected: string | null;
  hovered: string | null;
  onHover: (part: string | null) => void;
  onSelect: (part: string) => void;
  reducedMotion: boolean;
  /** HTML markers keyed by part id; positioned over their anchors every frame. */
  markers: { current: Map<string, HTMLElement> };
  apiRef: Ref<CameraApi>;
  onFallback: (reason: FallbackReason) => void;
  onReady?: () => void;
}

/**
 * The interactive canvas for the explorer: one illustrative model on the shared stage,
 * orbit/zoom/pan, hover highlight and click-to-select on parts. Rendering is on demand.
 * Everything a reader can learn here is also in the HTML panel and the 2D view.
 */
export default function ExplorerCanvas(props: ExplorerCanvasProps) {
  const {
    model,
    selected,
    hovered,
    onHover,
    onSelect,
    reducedMotion,
    markers,
    apiRef,
    onFallback,
    onReady,
  } = props;
  const scene = MODEL_SCENES[model];
  const partStates = useMemo(() => {
    const states: Record<string, PartState> = {};
    if (hovered) states[hovered] = "hover";
    if (selected) states[selected] = "selected";
    return states;
  }, [hovered, selected]);
  const onError = useCallback(() => onFallback("render-error"), [onFallback]);
  const modelProps = {
    partStates,
    onPartOver: (p: string) => onHover(p),
    onPartOut: (p: string) => {
      if (p === hovered) onHover(null);
    },
    onPartClick: onSelect,
  };

  return (
    <ViewerErrorBoundary onError={onError}>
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
          onReady?.();
        }}
        onPointerMissed={() => onHover(null)}
        style={{ cursor: hovered ? "pointer" : "grab", touchAction: "none" }}
        aria-hidden="true"
      >
        <Stage floorRadius={model === "industrial-arm" || model === "mobile-manipulator" ? 2.6 : 2.2} />
        <ModelBody model={model} {...modelProps} />
        <CameraRig key={model} config={scene} reducedMotion={reducedMotion} apiRef={apiRef} />
        <HotspotProjector parts={scene.parts} markers={markers} center={scene.target} />
      </Canvas>
    </ViewerErrorBoundary>
  );
}

function ModelBody({ model, ...props }: { model: ModelId } & ModelProps) {
  switch (model) {
    case "humanoid":
      return <Humanoid {...props} />;
    case "industrial-arm":
      return <IndustrialArm {...props} />;
    case "quadruped":
      return <Quadruped {...props} />;
    case "mobile-manipulator":
      return <MobileManipulator {...props} />;
    case "delivery-robot":
      return <DeliveryRobot {...props} />;
    case "drone":
      return <Drone {...props} />;
    case "field-robot":
      return <FieldRobot {...props} />;
    case "floor-cleaner":
      return <FloorCleaner {...props} />;
    case "field-implement":
      return <FieldImplement {...props} />;
    case "underwater-vehicle":
      return <UnderwaterVehicle {...props} />;
    case "planetary-rover":
      return <PlanetaryRover {...props} />;
    case "free-flyer":
      return <FreeFlyer {...props} />;
    case "capsule-robot":
      return <CapsuleRobot {...props} />;
    case "personal-transporter":
      return <PersonalTransporter {...props} />;
  }
}
