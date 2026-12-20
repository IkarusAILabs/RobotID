import { useGlowMaterials, usePartMaterials } from "./materials";
import { useRoundedBox } from "./geometry";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative small six-wheeled delivery robot, built from primitives for this
 * project. Not a model of any real product. Parts: wheels, cargo, sensors, visibility,
 * connectivity. Shown parked: no motion is implied.
 */
export function DeliveryRobot(props: ModelProps) {
  return (
    <group>
      <Wheels {...props} />
      <Cargo {...props} />
      <Sensors {...props} />
      <Visibility {...props} />
      <Connectivity {...props} />
    </group>
  );
}

const WHEEL_R = 0.085;
const BODY_Y = 0.32;

function Wheels(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.wheels ?? "rest");
  const spots = [-0.22, 0, 0.22].flatMap((x) => [
    [x, 0.27],
    [x, -0.27],
  ]) as [number, number][];
  return (
    <group {...partHandlers("wheels", props)}>
      {spots.map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, WHEEL_R, z]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh material={m.joint} castShadow>
            <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.06, 28]} />
          </mesh>
          <mesh material={m.graphite} position={[0, z > 0 ? 0.031 : -0.031, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.004, 20]} />
          </mesh>
        </group>
      ))}
      {/* suspension arms joining the wheels on each side */}
      {[0.22, -0.22].map((z) => (
        <mesh key={z} material={m.graphite} position={[0, 0.13, z]}>
          <boxGeometry args={[0.5, 0.03, 0.03]} />
        </mesh>
      ))}
      <object3D name={anchorName("wheels")} position={[0.22, 0.12, 0.33]} />
    </group>
  );
}

function Cargo(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.cargo ?? "rest");
  const body = useRoundedBox(0.66, 0.3, 0.46, 0.06, 4);
  const lid = useRoundedBox(0.6, 0.07, 0.42, 0.03, 3);
  return (
    <group {...partHandlers("cargo", props)}>
      <mesh geometry={body} material={m.shell} position={[0, BODY_Y, 0]} castShadow />
      <mesh geometry={lid} material={m.shell} position={[-0.01, BODY_Y + 0.18, 0]} castShadow />
      {/* the seam where the lid opens */}
      <mesh material={m.graphite} position={[-0.01, BODY_Y + 0.145, 0]}>
        <boxGeometry args={[0.62, 0.006, 0.44]} />
      </mesh>
      <object3D name={anchorName("cargo")} position={[-0.05, BODY_Y + 0.25, 0.15]} />
    </group>
  );
}

function Sensors(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.sensors ?? "rest");
  const g = useGlowMaterials(props.glow);
  const panel = useRoundedBox(0.02, 0.12, 0.34, 0.01, 2);
  return (
    <group {...partHandlers("sensors", props)}>
      <mesh geometry={panel} material={m.graphite} position={[0.335, BODY_Y + 0.02, 0]} />
      {[-0.11, 0, 0.11].map((z) => (
        <mesh key={z} material={g.visor} position={[0.347, BODY_Y + 0.03, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 0.006, 18]} />
        </mesh>
      ))}
      {/* side cameras */}
      {[0.231, -0.231].map((z) => (
        <mesh key={z} material={g.visor} position={[0.18, BODY_Y + 0.06, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.006, 16]} />
        </mesh>
      ))}
      <object3D name={anchorName("sensors")} position={[0.4, BODY_Y + 0.06, 0]} />
    </group>
  );
}

function Visibility(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.visibility ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("visibility", props)}>
      <group position={[-0.26, BODY_Y + 0.21, 0.15]}>
        <mesh material={m.graphite} position={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.8, 10]} />
        </mesh>
        <mesh material={g.amber} position={[0.06, 0.74, 0]}>
          <boxGeometry args={[0.12, 0.08, 0.004]} />
        </mesh>
        <mesh material={g.amber} position={[0, 0.81, 0]}>
          <sphereGeometry args={[0.016, 12, 8]} />
        </mesh>
      </group>
      {/* front and rear lights */}
      <mesh material={g.blue} position={[0.346, BODY_Y - 0.08, 0]}>
        <boxGeometry args={[0.004, 0.012, 0.3]} />
      </mesh>
      <mesh material={g.amber} position={[-0.331, BODY_Y - 0.08, 0]}>
        <boxGeometry args={[0.004, 0.012, 0.3]} />
      </mesh>
      <object3D name={anchorName("visibility")} position={[-0.2, BODY_Y + 0.95, 0.15]} />
    </group>
  );
}

function Connectivity(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.connectivity ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group position={[0.17, BODY_Y + 0.215, -0.12]} {...partHandlers("connectivity", props)}>
      <mesh material={m.graphite}>
        <cylinderGeometry args={[0.045, 0.05, 0.03, 24]} />
      </mesh>
      <mesh material={g.teal} position={[0, 0.017, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.004, 24]} />
      </mesh>
      <object3D name={anchorName("connectivity")} position={[0, 0.08, -0.04]} />
    </group>
  );
}
