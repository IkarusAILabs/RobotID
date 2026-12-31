import { useRoundedBox } from "./geometry";
import { useGlowMaterials, usePartMaterials } from "./materials";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative self-driving chair for one person: a padded seat on a low base with
 * two large and two small wheels, sensors around the base, a screen on one armrest and a stop
 * button on the other. Built from primitives for this project; not a model of any real product.
 * Parts: seat, wheels, sensors, screen, stop.
 */
export function PersonalTransporter(props: ModelProps) {
  return (
    <group>
      <Seat {...props} />
      <Wheels {...props} />
      <Sensors {...props} />
      <Screen {...props} />
      <Stop {...props} />
    </group>
  );
}

function Seat(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.seat ?? "rest");
  const cushion = useRoundedBox(0.46, 0.09, 0.46, 0.035, 4);
  const back = useRoundedBox(0.09, 0.5, 0.44, 0.035, 4);
  const base = useRoundedBox(0.56, 0.14, 0.4, 0.04, 4);
  return (
    <group {...partHandlers("seat", props)}>
      <mesh geometry={base} material={m.shell} position={[0, 0.24, 0]} castShadow />
      <mesh material={m.graphite} position={[-0.04, 0.36, 0]}>
        <cylinderGeometry args={[0.06, 0.08, 0.12, 24]} />
      </mesh>
      <mesh geometry={cushion} material={m.accent} position={[0, 0.46, 0]} castShadow />
      <mesh geometry={back} material={m.accent} position={[-0.24, 0.72, 0]} rotation={[0, 0, 0.12]} castShadow />
      {[0.27, -0.27].map((z) => (
        <group key={z}>
          <mesh material={m.graphite} position={[-0.02, 0.66, z]}>
            <boxGeometry args={[0.36, 0.04, 0.06]} />
          </mesh>
          <mesh material={m.graphite} position={[-0.17, 0.56, z]}>
            <boxGeometry args={[0.04, 0.2, 0.04]} />
          </mesh>
        </group>
      ))}
      {/* footrest */}
      <mesh material={m.graphite} position={[0.4, 0.12, 0]}>
        <boxGeometry args={[0.2, 0.025, 0.3]} />
      </mesh>
      <mesh material={m.graphite} position={[0.3, 0.17, 0]} rotation={[0, 0, -0.6]}>
        <boxGeometry args={[0.03, 0.14, 0.08]} />
      </mesh>
      <object3D name={anchorName("seat")} position={[-0.24, 1.02, 0]} />
    </group>
  );
}

function Wheels(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.wheels ?? "rest");
  return (
    <group {...partHandlers("wheels", props)}>
      {([[-0.18, 0.15], [0.22, 0.09]] as const).flatMap(([x, r]) =>
        [0.25, -0.25].map((z) => (
          <group key={`${x}${z}`} position={[x, r, z]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh material={m.joint} castShadow>
              <cylinderGeometry args={[r, r, 0.07, 32]} />
            </mesh>
            <mesh material={m.graphite} position={[0, z > 0 ? 0.037 : -0.037, 0]}>
              <cylinderGeometry args={[r * 0.45, r * 0.45, 0.004, 20]} />
            </mesh>
          </group>
        )),
      )}
      <object3D name={anchorName("wheels")} position={[-0.18, 0.2, 0.34]} />
    </group>
  );
}

function Sensors(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.sensors ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("sensors", props)}>
      <mesh material={g.visor} position={[0.284, 0.25, 0]}>
        <boxGeometry args={[0.01, 0.05, 0.28]} />
      </mesh>
      {/* a sensor behind the head, to see over the passenger */}
      <mesh material={m.graphite} position={[-0.32, 1.0, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.16, 12]} />
      </mesh>
      <mesh material={m.graphite} position={[-0.32, 1.1, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.05, 28]} />
      </mesh>
      <mesh material={g.blue} position={[-0.32, 1.1, 0]}>
        <cylinderGeometry args={[0.052, 0.052, 0.01, 28]} />
      </mesh>
      <object3D name={anchorName("sensors")} position={[0.31, 0.28, 0.08]} />
    </group>
  );
}

function Screen(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.screen ?? "rest");
  const g = useGlowMaterials(props.glow);
  const frame = useRoundedBox(0.025, 0.11, 0.16, 0.01, 3);
  return (
    <group {...partHandlers("screen", props)}>
      <mesh material={m.graphite} position={[0.16, 0.72, 0.27]}>
        <cylinderGeometry args={[0.01, 0.01, 0.1, 12]} />
      </mesh>
      <mesh geometry={frame} material={m.graphite} position={[0.17, 0.8, 0.24]} rotation={[0, 0, -0.4]} />
      <mesh material={g.teal} position={[0.157, 0.805, 0.24]} rotation={[0, 0, -0.4]}>
        <boxGeometry args={[0.004, 0.075, 0.12]} />
      </mesh>
      <object3D name={anchorName("screen")} position={[0.18, 0.89, 0.24]} />
    </group>
  );
}

function Stop(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.stop ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("stop", props)}>
      <mesh material={m.shell} position={[0.1, 0.695, -0.27]}>
        <cylinderGeometry args={[0.036, 0.036, 0.03, 24]} />
      </mesh>
      <mesh material={g.amber} position={[0.1, 0.722, -0.27]}>
        <cylinderGeometry args={[0.026, 0.026, 0.026, 24]} />
      </mesh>
      <object3D name={anchorName("stop")} position={[0.1, 0.78, -0.27]} />
    </group>
  );
}
