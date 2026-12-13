import { useGlowMaterials, usePartMaterials } from "./materials";
import { useRoundedBox } from "./geometry";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative six-axis industrial arm, built from primitives for this project. Not
 * a model of any real product. Parts: base, joints, wrist, gripper, controller, safety.
 * Shown in a fixed, resting pose: no motion is implied.
 */
export { ARM_PARTS } from "../parts";

export function IndustrialArm(props: ModelProps) {
  return (
    <group position={[0.15, 0, 0]}>
      <Safety {...props} />
      <Controller {...props} />
      <Base {...props} />
    </group>
  );
}

function Base(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.base ?? "rest");
  return (
    <group>
      <group {...partHandlers("base", props)}>
        <mesh material={m.graphite} position={[0, 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.29, 0.1, 40]} />
        </mesh>
        <mesh material={m.shell} position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.2, 0.2, 40]} />
        </mesh>
        <object3D name={anchorName("base")} position={[0.2, 0.16, 0.12]} />
      </group>
      {/* turret, rotated a little to show the pose */}
      <group position={[0, 0.3, 0]} rotation={[0, -0.5, 0]}>
        <Joints {...props} />
      </group>
    </group>
  );
}

function Joints(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.joints ?? "rest");
  const upper = useRoundedBox(0.15, 0.62, 0.15, 0.06, 4);
  const fore = useRoundedBox(0.12, 0.52, 0.12, 0.05, 4);
  return (
    <group>
      <group {...partHandlers("joints", props)}>
        <mesh material={m.shell} position={[0, 0.08, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.17, 0.16, 36]} />
        </mesh>
      </group>
      {/* shoulder */}
      <group position={[0, 0.2, 0]} rotation={[0, 0, 0.35]}>
        <group {...partHandlers("joints", props)}>
          <mesh material={m.graphite} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.12, 0.24, 32]} />
          </mesh>
          <mesh geometry={upper} material={m.shell} position={[0, 0.3, 0]} castShadow />
        </group>
        {/* elbow */}
        <group position={[0, 0.62, 0]} rotation={[0, 0, -1.55]}>
          <group {...partHandlers("joints", props)}>
            <mesh material={m.graphite} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.095, 0.095, 0.2, 32]} />
            </mesh>
            <mesh geometry={fore} material={m.shell} position={[0, 0.26, 0]} castShadow />
            <object3D name={anchorName("joints")} position={[0, 0, 0.13]} />
          </group>
          <group position={[0, 0.54, 0]} rotation={[0, 0, -0.6]}>
            <Wrist {...props} />
          </group>
        </group>
      </group>
    </group>
  );
}

function Wrist(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.wrist ?? "rest");
  return (
    <group>
      <group {...partHandlers("wrist", props)}>
        <mesh material={m.graphite} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.15, 28]} />
        </mesh>
        <mesh material={m.shell} position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.06, 0.065, 0.1, 28]} />
        </mesh>
        <mesh material={m.joint} position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.025, 28]} />
        </mesh>
        <object3D name={anchorName("wrist")} position={[0, 0.04, 0.09]} />
      </group>
      <group position={[0, 0.155, 0]}>
        <Gripper {...props} />
      </group>
    </group>
  );
}

function Gripper(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.gripper ?? "rest");
  const g = useGlowMaterials(props.glow);
  const palm = useRoundedBox(0.13, 0.05, 0.07, 0.015, 3);
  const finger = useRoundedBox(0.022, 0.1, 0.05, 0.008, 2);
  return (
    <group {...partHandlers("gripper", props)}>
      <mesh geometry={palm} material={m.graphite} position={[0, 0.025, 0]} />
      <mesh geometry={finger} material={m.accent} position={[0.045, 0.1, 0]} />
      <mesh geometry={finger} material={m.accent} position={[-0.045, 0.1, 0]} />
      <mesh material={g.teal} position={[0, 0.03, 0.036]}>
        <boxGeometry args={[0.05, 0.006, 0.003]} />
      </mesh>
      <object3D name={anchorName("gripper")} position={[0, 0.1, 0.05]} />
    </group>
  );
}

function Controller(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.controller ?? "rest");
  const g = useGlowMaterials(props.glow);
  const cabinet = useRoundedBox(0.34, 0.62, 0.3, 0.03, 3);
  const pendant = useRoundedBox(0.16, 0.22, 0.04, 0.02, 3);
  return (
    <group position={[-0.78, 0, -0.2]} {...partHandlers("controller", props)}>
      <mesh geometry={cabinet} material={m.graphite} position={[0, 0.31, 0]} castShadow />
      <mesh material={g.blue} position={[0, 0.5, 0.152]}>
        <boxGeometry args={[0.18, 0.012, 0.004]} />
      </mesh>
      {/* teach pendant on its hook, with its stop button */}
      <group position={[0.1, 0.34, 0.17]} rotation={[-0.15, 0, 0]}>
        <mesh geometry={pendant} material={m.shell} />
        <mesh material={g.amber} position={[0, 0.07, 0.024]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.012, 20]} />
        </mesh>
      </group>
      <object3D name={anchorName("controller")} position={[0, 0.42, 0.17]} />
    </group>
  );
}

function Safety(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.safety ?? "rest");
  const g = useGlowMaterials(props.glow);
  const posts = [
    [0.95, 0.75],
    [0.95, -0.75],
  ] as const;
  return (
    <group {...partHandlers("safety", props)}>
      {/* marked floor zone around the arm's reach */}
      <mesh material={g.amber} position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.02, 1.05, 96]} />
      </mesh>
      {/* light-curtain posts at the opening of the zone */}
      {posts.map(([x, z]) => (
        <group key={z} position={[x, 0, z]}>
          <mesh material={m.graphite} position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[0.05, 0.9, 0.05]} />
          </mesh>
          <mesh material={g.amber} position={[0, 0.45, z > 0 ? -0.026 : 0.026]}>
            <boxGeometry args={[0.012, 0.78, 0.004]} />
          </mesh>
        </group>
      ))}
      <object3D name={anchorName("safety")} position={[0.95, 0.6, 0.75]} />
    </group>
  );
}
