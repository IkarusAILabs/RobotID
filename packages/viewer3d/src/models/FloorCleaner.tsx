import { useGlowMaterials, usePartMaterials } from "./materials";
import { useRoundedBox } from "./geometry";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative home floor-cleaning robot beside its dock, built from primitives
 * for this project. Not a model of any real product. Parts: body, brushes, sensors, dock,
 * connectivity. Shown parked in front of the dock.
 */
export function FloorCleaner(props: ModelProps) {
  return (
    <group>
      <Body {...props} />
      <Brushes {...props} />
      <Sensors {...props} />
      <Dock {...props} />
      <Connectivity {...props} />
    </group>
  );
}

const R = 0.17;
const H = 0.07;
/** The robot sits in front of the dock, along +x. */
const X = 0.12;

function Body(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.body ?? "rest");
  return (
    <group {...partHandlers("body", props)}>
      <mesh material={m.shell} position={[X, 0.012 + H / 2, 0]} castShadow>
        <cylinderGeometry args={[R, R, H, 48]} />
      </mesh>
      {/* lid seam and drive wheels peeking out at the sides */}
      <mesh material={m.graphite} position={[X - 0.03, 0.012 + H + 0.001, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.002, 40]} />
      </mesh>
      {[R - 0.01, -(R - 0.01)].map((z) => (
        <mesh key={z} material={m.joint} position={[X, 0.03, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.02, 20]} />
        </mesh>
      ))}
      <object3D name={anchorName("body")} position={[X - 0.08, 0.012 + H + 0.03, 0.1]} />
    </group>
  );
}

function Brushes(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.brushes ?? "rest");
  return (
    <group {...partHandlers("brushes", props)}>
      {/* a side brush at the front corner, with three bristle arms */}
      <group position={[X + 0.12, 0.008, 0.11]}>
        <mesh material={m.graphite}>
          <cylinderGeometry args={[0.015, 0.015, 0.01, 12]} />
        </mesh>
        {[0, 1, 2].map((k) => (
          <mesh key={k} material={m.accent} rotation={[0, (k * 2 * Math.PI) / 3, 0]} position={[0, 0, 0]}>
            <boxGeometry args={[0.13, 0.003, 0.006]} />
          </mesh>
        ))}
      </group>
      {/* the main roller under the body, seen from the side */}
      <mesh material={m.accent} position={[X + 0.02, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.2, 14]} />
      </mesh>
      <object3D name={anchorName("brushes")} position={[X + 0.2, 0.02, 0.17]} />
    </group>
  );
}

function Sensors(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.sensors ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("sensors", props)}>
      {/* a round range-sensor turret on top and a front camera window */}
      <mesh material={m.graphite} position={[X + 0.06, 0.012 + H + 0.015, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.03, 32]} />
      </mesh>
      <mesh material={g.visor} position={[X + 0.06, 0.012 + H + 0.016, 0]}>
        <cylinderGeometry args={[0.041, 0.041, 0.01, 32]} />
      </mesh>
      <mesh material={g.visor} position={[X + R - 0.003, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.006, 16]} />
      </mesh>
      <object3D name={anchorName("sensors")} position={[X + 0.06, 0.012 + H + 0.08, 0]} />
    </group>
  );
}

function Dock(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.dock ?? "rest");
  const tower = useRoundedBox(0.16, 0.34, 0.3, 0.03, 4);
  return (
    <group {...partHandlers("dock", props)}>
      <mesh geometry={tower} material={m.shell} position={[-0.17, 0.17, 0]} castShadow />
      {/* the ramp the robot drives onto, and the bin door on the front */}
      <mesh material={m.graphite} position={[-0.04, 0.005, 0]}>
        <boxGeometry args={[0.18, 0.01, 0.28]} />
      </mesh>
      <mesh material={m.graphite} position={[-0.089, 0.23, 0]}>
        <boxGeometry args={[0.004, 0.12, 0.2]} />
      </mesh>
      <object3D name={anchorName("dock")} position={[-0.17, 0.4, 0.1]} />
    </group>
  );
}

function Connectivity(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.connectivity ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("connectivity", props)}>
      {/* a status light on the robot and on the dock */}
      <mesh material={g.teal} position={[X - 0.08, 0.012 + H + 0.002, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.004, 16]} />
      </mesh>
      <mesh material={m.graphite} position={[-0.17, 0.343, 0]}>
        <boxGeometry args={[0.06, 0.006, 0.06]} />
      </mesh>
      <mesh material={g.teal} position={[-0.17, 0.347, 0]}>
        <boxGeometry args={[0.03, 0.004, 0.03]} />
      </mesh>
      <object3D name={anchorName("connectivity")} position={[X - 0.08, 0.012 + H + 0.06, -0.06]} />
    </group>
  );
}
