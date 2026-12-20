import { useGlowMaterials, usePartMaterials } from "./materials";
import { useRoundedBox } from "./geometry";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative small electric field robot (a tool carrier that drives along crop
 * rows), built from primitives for this project. Not a model of any real product. Parts:
 * chassis, wheels, tool, guidance, safety. Shown parked: no motion is implied.
 */
export function FieldRobot(props: ModelProps) {
  return (
    <group>
      <Chassis {...props} />
      <Wheels {...props} />
      <Tool {...props} />
      <Guidance {...props} />
      <Safety {...props} />
    </group>
  );
}

const WHEEL_R = 0.13;
const BODY_Y = 0.34;
const WHEELS: [number, number][] = [
  [0.3, 0.27],
  [0.3, -0.27],
  [-0.3, 0.27],
  [-0.3, -0.27],
];

function Chassis(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.chassis ?? "rest");
  const body = useRoundedBox(0.62, 0.2, 0.36, 0.05, 4);
  return (
    <group {...partHandlers("chassis", props)}>
      <mesh geometry={body} material={m.shell} position={[0, BODY_Y, 0]} castShadow />
      {/* battery hatch seam */}
      <mesh material={m.graphite} position={[-0.05, BODY_Y + 0.101, 0]}>
        <boxGeometry args={[0.3, 0.004, 0.26]} />
      </mesh>
      <object3D name={anchorName("chassis")} position={[-0.05, BODY_Y + 0.16, 0.12]} />
    </group>
  );
}

function Wheels(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.wheels ?? "rest");
  return (
    <group {...partHandlers("wheels", props)}>
      {WHEELS.map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, WHEEL_R, z]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh material={m.joint} castShadow>
            <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.08, 28]} />
          </mesh>
          {/* tread ribs */}
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <mesh
              key={k}
              material={m.graphite}
              position={[Math.cos((k * Math.PI) / 3) * WHEEL_R, 0, Math.sin((k * Math.PI) / 3) * WHEEL_R]}
              rotation={[0, -(k * Math.PI) / 3, 0]}
            >
              <boxGeometry args={[0.012, 0.082, 0.03]} />
            </mesh>
          ))}
        </group>
      ))}
      <object3D name={anchorName("wheels")} position={[0.3, 0.14, 0.36]} />
    </group>
  );
}

function Tool(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.tool ?? "rest");
  return (
    <group {...partHandlers("tool", props)}>
      {/* a tool bar under the body with three tines that work the soil between plants */}
      <mesh material={m.graphite} position={[0, 0.14, 0]}>
        <boxGeometry args={[0.04, 0.03, 0.44]} />
      </mesh>
      {[-0.15, 0, 0.15].map((z) => (
        <mesh key={z} material={m.accent} position={[0.02, 0.07, z]} rotation={[0, 0, -0.35]}>
          <boxGeometry args={[0.02, 0.13, 0.03]} />
        </mesh>
      ))}
      {[0.1, -0.1].map((z) => (
        <mesh key={z} material={m.graphite} position={[0, 0.2, z]}>
          <boxGeometry args={[0.03, 0.1, 0.03]} />
        </mesh>
      ))}
      <object3D name={anchorName("tool")} position={[0.06, 0.05, 0.22]} />
    </group>
  );
}

function Guidance(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.guidance ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("guidance", props)}>
      {/* satellite-positioning antenna on a short mast */}
      <mesh material={m.graphite} position={[-0.18, BODY_Y + 0.2, 0]}>
        <cylinderGeometry args={[0.01, 0.01, 0.2, 10]} />
      </mesh>
      <mesh material={m.shell} position={[-0.18, BODY_Y + 0.31, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.03, 24]} />
      </mesh>
      {/* front camera looking along the row */}
      <mesh material={m.graphite} position={[0.32, BODY_Y + 0.04, 0]}>
        <boxGeometry args={[0.03, 0.06, 0.12]} />
      </mesh>
      <mesh material={g.visor} position={[0.336, BODY_Y + 0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 0.006, 18]} />
      </mesh>
      <object3D name={anchorName("guidance")} position={[-0.18, BODY_Y + 0.38, 0]} />
    </group>
  );
}

function Safety(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.safety ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("safety", props)}>
      {/* soft front bumper and a red stop button on top */}
      <mesh material={m.joint} position={[0.37, BODY_Y - 0.08, 0]}>
        <boxGeometry args={[0.03, 0.04, 0.34]} />
      </mesh>
      <mesh material={m.graphite} position={[0.16, BODY_Y + 0.11, 0.12]}>
        <cylinderGeometry args={[0.03, 0.03, 0.02, 20]} />
      </mesh>
      <mesh material={g.amber} position={[0.16, BODY_Y + 0.13, 0.12]}>
        <cylinderGeometry args={[0.022, 0.022, 0.015, 20]} />
      </mesh>
      <object3D name={anchorName("safety")} position={[0.4, BODY_Y - 0.02, 0.16]} />
    </group>
  );
}
