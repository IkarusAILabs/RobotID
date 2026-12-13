import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import { MathUtils, Spherical, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { anchorName } from "./models/types";
import { spreadMarkers, type ScreenPoint } from "./spread";
import { VIEW_DIRECTION, type CameraApi, type RigConfig } from "./views";

interface Tween {
  fromPos: Vector3;
  toPos: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
  t: number;
  duration: number;
}

const CAMERA_TWEEN_S = 0.48; // duration.camera (design_system.md §3.8)

/**
 * Orbit, zoom and pan with pointer, touch or the button API; preset views and focus moves
 * tween in 480 ms, or cut under reduced motion. No auto-rotate, no damping loop: the scene
 * renders only when something changes (frameloop="demand").
 */
export function CameraRig({
  config,
  reducedMotion,
  apiRef,
}: {
  config: RigConfig;
  reducedMotion: boolean;
  apiRef: Ref<CameraApi>;
}) {
  const { camera, gl, invalidate, scene } = useThree();
  const tween = useRef<Tween | null>(null);
  const home = useMemo(() => {
    const target = new Vector3(...config.target);
    const dir = new Vector3(...VIEW_DIRECTION.front).normalize();
    return { target, position: target.clone().addScaledVector(dir, config.distance) };
  }, [config]);

  const controls = useMemo(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = false;
    c.autoRotate = false;
    c.screenSpacePanning = true;
    c.minDistance = config.minDistance;
    c.maxDistance = config.maxDistance;
    c.maxPolarAngle = Math.PI * 0.53;
    c.rotateSpeed = 0.7;
    c.zoomSpeed = 0.8;
    return c;
  }, [camera, gl, config]);

  useEffect(() => {
    camera.position.copy(home.position);
    controls.target.copy(home.target);
    controls.update();
    const onChange = () => invalidate();
    controls.addEventListener("change", onChange);
    invalidate();
    return () => {
      controls.removeEventListener("change", onChange);
      controls.dispose();
    };
  }, [camera, controls, home, invalidate]);

  const moveTo = (position: Vector3, target: Vector3) => {
    if (reducedMotion) {
      tween.current = null;
      camera.position.copy(position);
      controls.target.copy(target);
      controls.update();
      invalidate();
      return;
    }
    tween.current = {
      fromPos: camera.position.clone(),
      toPos: position,
      fromTarget: controls.target.clone(),
      toTarget: target,
      t: 0,
      duration: CAMERA_TWEEN_S,
    };
    invalidate();
  };

  useImperativeHandle(apiRef, () => ({
    setView(view) {
      const dir = new Vector3(...VIEW_DIRECTION[view]).normalize();
      moveTo(home.target.clone().addScaledVector(dir, config.distance), home.target.clone());
    },
    focusPart(part) {
      const anchor = scene.getObjectByName(anchorName(part));
      if (!anchor) return;
      const p = anchor.getWorldPosition(new Vector3());
      const target = home.target.clone().lerp(p, 0.6);
      // Look at the part from its own side, a little closer than the home distance.
      const out = new Vector3(p.x - home.target.x, 0, p.z - home.target.z);
      if (out.lengthSq() < 1e-4) out.set(0, 0, 1);
      out.normalize();
      const dir = out
        .multiplyScalar(1)
        .add(new Vector3(0, 0.25, 0))
        .normalize();
      const dist = MathUtils.clamp(config.distance * 0.78, config.minDistance, config.maxDistance);
      moveTo(target.clone().addScaledVector(dir, dist), target);
    },
    rotate(azimuth, polar) {
      const offset = camera.position.clone().sub(controls.target);
      const s = new Spherical().setFromVector3(offset);
      s.theta += azimuth;
      s.phi = MathUtils.clamp(s.phi + polar, 0.12, controls.maxPolarAngle);
      offset.setFromSpherical(s);
      moveTo(controls.target.clone().add(offset), controls.target.clone());
    },
    zoom(factor) {
      const offset = camera.position.clone().sub(controls.target);
      const len = MathUtils.clamp(offset.length() * factor, config.minDistance, config.maxDistance);
      moveTo(controls.target.clone().add(offset.setLength(len)), controls.target.clone());
    },
    pan(dx, dy) {
      const right = new Vector3().setFromMatrixColumn(camera.matrix, 0).multiplyScalar(dx);
      const up = new Vector3().setFromMatrixColumn(camera.matrix, 1).multiplyScalar(dy);
      const shift = right.add(up);
      moveTo(camera.position.clone().add(shift), controls.target.clone().add(shift));
    },
    reset() {
      moveTo(home.position.clone(), home.target.clone());
    },
  }));

  useFrame((_, delta) => {
    const tw = tween.current;
    if (!tw) return;
    tw.t = Math.min(1, tw.t + delta / tw.duration);
    const e = 1 - Math.pow(1 - tw.t, 3);
    camera.position.lerpVectors(tw.fromPos, tw.toPos, e);
    controls.target.lerpVectors(tw.fromTarget, tw.toTarget, e);
    controls.update();
    if (tw.t >= 1) tween.current = null;
    else invalidate();
  });

  return null;
}

/**
 * Positions HTML hotspot markers over their 3D anchors on every rendered frame. Markers are
 * real buttons outside the canvas (keyboard and screen-reader reachable). A marker whose
 * Mount it after CameraRig so it reads the camera after the rig moved it. A marker whose
 * anchor is on the far side of the model is flagged data-occluded (drawn hollow, still listed).
 */
export function HotspotProjector({
  parts,
  markers,
  center: centerAt,
}: {
  parts: readonly string[];
  markers: { current: Map<string, HTMLElement> };
  center: [number, number, number];
}) {
  const invalidate = useThree((s) => s.invalidate);
  const world = useMemo(() => new Vector3(), []);
  const center = useMemo(() => new Vector3(), []);
  const view = useMemo(() => new Vector3(), []);
  const rel = useMemo(() => new Vector3(), []);

  useEffect(() => {
    invalidate();
  }, [parts, invalidate]);

  // Read camera, scene and size from the live frame state: a size captured at render time can
  // be the canvas's default 300×150 from before it was measured.
  useFrame(({ camera, scene, size }) => {
    // useFrame runs before the renderer refreshes matrices; project with this frame's camera.
    camera.updateMatrixWorld();
    // Depth along the view direction: an anchor deeper than the model's centre is on its far side.
    center.set(...centerAt);
    view.subVectors(center, camera.position);
    const centreDepth = view.length();
    view.normalize();
    const placed: (ScreenPoint & { el: HTMLElement })[] = [];
    for (const part of parts) {
      const el = markers.current.get(part);
      const anchor = scene.getObjectByName(anchorName(part));
      if (!el || !anchor) continue;
      anchor.getWorldPosition(world);
      const behindModel = rel.subVectors(world, camera.position).dot(view) > centreDepth + 0.03;
      world.project(camera);
      const visible = world.z < 1 && Math.abs(world.x) <= 1.05 && Math.abs(world.y) <= 1.05;
      placed.push({
        el,
        x: ((world.x + 1) / 2) * size.width,
        y: ((1 - world.y) / 2) * size.height,
        yields: behindModel,
        active: visible,
      });
      el.dataset.offscreen = visible ? "false" : "true";
      el.dataset.occluded = behindModel ? "true" : "false";
    }
    // Projected anchors can land on top of each other: nudge markers so no two targets overlap.
    spreadMarkers(placed);
    for (const { el, x, y } of placed) {
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
  });

  return null;
}
