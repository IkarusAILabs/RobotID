import { useGlowMaterials, usePartMaterials } from "./materials";
import { useRoundedBox } from "./geometry";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative mobile robot with an arm for handling boxes, built from primitives
 * for this project. Not a model of any real product. Parts: base, mast, arm, gripper,
 * perception. The boxes beside it are scenery. Shown in a fixed pose: no motion is implied.
 */
export function MobileManipulator(props: ModelProps) {
  return (
    <group position={[-0.2, 0, 0]}>
      <Boxes />
      <Base {...props} />
      <Mast {...props} />
    </group>
  );
}

const MAST_X = -0.12;
const MAST_TOP = 1.5;
const SHOULDER_Y = 1.05;

function Boxes() {
  const stack = [
    [0.95, 0.15, 0.1, 0.3],
    [0.95, 0.45, 0.1, 0.3],
    [0.95, 0.15, -0.25, 0.3],
    [1.27, 0.15, -0.08, 0.3],
  ] as const;
  return (
    <group>
      {stack.map(([x, y, z, s]) => (
        <mesh key={`${x}:${y}:${z}`} position={[x, y, z]} castShadow receiveShadow>
          <boxGeometry args={[s, s, s]} />
          <meshStandardMaterial color="#b98d5a" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function Base(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.base ?? "rest");
  const g = useGlowMaterials(props.glow);
  const body = useRoundedBox(0.86, 0.28, 0.66, 0.05, 4);
  const wheels = [
    [0.3, 0.3],
    [0.3, -0.3],
    [-0.3, 0.3],
    [-0.3, -0.3],
  ] as const;
  return (
    <group {...partHandlers("base", props)}>
      <mesh geometry={body} material={m.graphite} position={[0, 0.22, 0]} castShadow />
      <mesh material={m.shell} position={[0, 0.37, 0]}>
        <boxGeometry args={[0.8, 0.03, 0.6]} />
      </mesh>
      {wheels.map(([x, z]) => (
        <mesh key={`${x}:${z}`} material={m.joint} position={[x, 0.075, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.075, 0.075, 0.06, 24]} />
        </mesh>
      ))}
      {/* light strip all round, so people nearby can see it is on */}
      {[0.331, -0.331].map((z) => (
        <mesh key={z} material={g.amber} position={[0, 0.16, z]}>
          <boxGeometry args={[0.7, 0.014, 0.004]} />
        </mesh>
      ))}
      <object3D name={anchorName("base")} position={[0.25, 0.3, 0.36]} />
    </group>
  );
}

function Mast(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.mast ?? "rest");
  const column = useRoundedBox(0.16, MAST_TOP - 0.42, 0.16, 0.03, 3);
  return (
    <group position={[MAST_X, 0, 0]}>
      <group {...partHandlers("mast", props)}>
        <mesh material={m.graphite} position={[0, 0.41, 0]}>
          <cylinderGeometry args={[0.2, 0.22, 0.05, 36]} />
        </mesh>
        <mesh geometry={column} material={m.shell} position={[0, (MAST_TOP + 0.42) / 2, 0]} castShadow />
        <object3D name={anchorName("mast")} position={[-0.1, 0.75, 0.12]} />
      </group>
      <group position={[0, SHOULDER_Y, 0]}>
        <Arm {...props} />
      </group>
      <group position={[0, MAST_TOP, 0]}>
        <Perception {...props} />
      </group>
    </group>
  );
}

function Arm(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.arm ?? "rest");
  const upper = useRoundedBox(0.5, 0.11, 0.11, 0.04, 3);
  const fore = useRoundedBox(0.4, 0.09, 0.09, 0.035, 3);
  return (
    <group>
      <group {...partHandlers("arm", props)}>
        <mesh material={m.graphite} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.22, 28]} />
        </mesh>
        <group rotation={[0, 0, -0.25]}>
          <mesh geometry={upper} material={m.shell} position={[0.25, 0, 0]} castShadow />
          <group position={[0.5, 0, 0]} rotation={[0, 0, -0.9]}>
            <mesh material={m.graphite} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.17, 24]} />
            </mesh>
            <mesh geometry={fore} material={m.shell} position={[0.2, 0, 0]} castShadow />
            <object3D name={anchorName("arm")} position={[0, 0.1, 0.08]} />
            <group position={[0.42, 0, 0]} rotation={[0, 0, 1.15]}>
              <Gripper {...props} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

function Gripper(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.gripper ?? "rest");
  const plate = useRoundedBox(0.05, 0.26, 0.26, 0.012, 2);
  const cups = [
    [0.07, 0.07],
    [0.07, -0.07],
    [-0.07, 0.07],
    [-0.07, -0.07],
  ] as const;
  return (
    <group {...partHandlers("gripper", props)}>
      <mesh material={m.graphite} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.045, 0.045, 0.06, 20]} />
      </mesh>
      <mesh geometry={plate} material={m.accent} position={[0.05, 0, 0]} />
      {cups.map(([y, z]) => (
        <mesh key={`${y}:${z}`} material={m.joint} position={[0.085, y, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.03, 0.025, 0.025, 18]} />
        </mesh>
      ))}
      <object3D name={anchorName("gripper")} position={[0.12, 0.1, 0.12]} />
    </group>
  );
}

function Perception(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.perception ?? "rest");
  const g = useGlowMaterials(props.glow);
  const head = useRoundedBox(0.2, 0.12, 0.24, 0.03, 3);
  return (
    <group {...partHandlers("perception", props)}>
      <mesh geometry={head} material={m.graphite} position={[0.03, 0.06, 0]} castShadow />
      <mesh material={g.visor} position={[0.131, 0.065, 0]}>
        <boxGeometry args={[0.004, 0.06, 0.18]} />
      </mesh>
      <mesh material={g.blue} position={[0.132, 0.02, 0]}>
        <boxGeometry args={[0.003, 0.008, 0.14]} />
      </mesh>
      <object3D name={anchorName("perception")} position={[0.1, 0.18, 0]} />
    </group>
  );
}
