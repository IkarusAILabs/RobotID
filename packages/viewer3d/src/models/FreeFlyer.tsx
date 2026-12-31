import { useRoundedBox } from "./geometry";
import { useGlowMaterials, usePartMaterials } from "./materials";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative free-flying robot for the inside of a space station: a round body
 * with a padded ring, air vents, cameras, a small gripper and a screen. It floats above its
 * dock. Built from primitives for this project; not a model of any real robot.
 * Parts: body, propulsion, cameras, gripper, screen.
 */
export function FreeFlyer(props: ModelProps) {
  return (
    <group>
      <Body {...props} />
      <Propulsion {...props} />
      <Cameras {...props} />
      <Gripper {...props} />
      <Screen {...props} />
    </group>
  );
}

const Y = 0.62;

function Body(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.body ?? "rest");
  return (
    <group {...partHandlers("body", props)}>
      <mesh material={m.shell} position={[0, Y, 0]} castShadow>
        <sphereGeometry args={[0.26, 48, 32]} />
      </mesh>
      <mesh material={m.accent} position={[0, Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.262, 0.03, 16, 56]} />
      </mesh>
      {/* the dock it returns to */}
      <mesh material={m.graphite} position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.2, 0.24, 0.06, 40]} />
      </mesh>
      <object3D name={anchorName("body")} position={[0, Y + 0.3, 0]} />
    </group>
  );
}

function Propulsion(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.propulsion ?? "rest");
  return (
    <group {...partHandlers("propulsion", props)}>
      {[1, -1].map((side) => (
        <group key={side} position={[0, Y, side * 0.29]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh material={m.graphite} castShadow>
            <cylinderGeometry args={[0.1, 0.11, 0.07, 32]} />
          </mesh>
          {[-0.05, 0, 0.05].map((x) => (
            <mesh key={x} material={m.joint} position={[x, side * 0.036, 0]}>
              <boxGeometry args={[0.02, 0.006, 0.14]} />
            </mesh>
          ))}
        </group>
      ))}
      <object3D name={anchorName("propulsion")} position={[0, Y + 0.08, 0.36]} />
    </group>
  );
}

function Cameras(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.cameras ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("cameras", props)}>
      {[0.07, -0.07].map((z) => (
        <group key={z} position={[0.215, Y + 0.13, z]} rotation={[0, 0, Math.PI / 2 - 0.5]}>
          <mesh material={m.graphite}>
            <cylinderGeometry args={[0.04, 0.04, 0.03, 24]} />
          </mesh>
          <mesh material={g.visor} position={[0, -0.018, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.008, 24]} />
          </mesh>
        </group>
      ))}
      <object3D name={anchorName("cameras")} position={[0.25, Y + 0.19, -0.08]} />
    </group>
  );
}

function Gripper(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.gripper ?? "rest");
  return (
    <group {...partHandlers("gripper", props)}>
      <mesh material={m.joint} position={[-0.3, Y - 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 0.14, 16]} />
      </mesh>
      {[0.035, -0.035].map((z) => (
        <mesh key={z} material={m.accent} position={[-0.41, Y - 0.06, z]}>
          <boxGeometry args={[0.1, 0.03, 0.016]} />
        </mesh>
      ))}
      <object3D name={anchorName("gripper")} position={[-0.42, Y, 0.04]} />
    </group>
  );
}

function Screen(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.screen ?? "rest");
  const g = useGlowMaterials(props.glow);
  const frame = useRoundedBox(0.03, 0.1, 0.18, 0.012, 3);
  return (
    <group {...partHandlers("screen", props)}>
      <mesh geometry={frame} material={m.graphite} position={[0.245, Y - 0.1, 0]} rotation={[0, 0, -0.35]} />
      <mesh material={g.teal} position={[0.262, Y - 0.106, 0]} rotation={[0, 0, -0.35]}>
        <boxGeometry args={[0.004, 0.018, 0.12]} />
      </mesh>
      <object3D name={anchorName("screen")} position={[0.29, Y - 0.12, 0.06]} />
    </group>
  );
}
