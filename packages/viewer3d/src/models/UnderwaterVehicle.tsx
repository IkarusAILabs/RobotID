import { useGlowMaterials, usePartMaterials } from "./materials";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative underwater vehicle, held on a stand as if on a ship's deck: a long
 * rounded hull with thrusters, a camera and sonar at the front, lights and a cable socket.
 * Built from primitives for this project; not a model of any real product.
 * Parts: hull, thrusters, sensors, lights, link.
 */
export function UnderwaterVehicle(props: ModelProps) {
  return (
    <group>
      <Hull {...props} />
      <Thrusters {...props} />
      <Sensors {...props} />
      <Lights {...props} />
      <Link {...props} />
    </group>
  );
}

const Y = 0.52;

function Hull(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.hull ?? "rest");
  return (
    <group {...partHandlers("hull", props)}>
      <mesh material={m.shell} position={[0, Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <capsuleGeometry args={[0.17, 0.72, 12, 40]} />
      </mesh>
      {[-0.22, 0.22].map((x) => (
        <group key={x}>
          <mesh material={m.accent} position={[x, Y, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.174, 0.174, 0.04, 40]} />
          </mesh>
          {/* the stand: the vehicle is shown out of the water */}
          <mesh material={m.graphite} position={[x, 0.18, 0]}>
            <boxGeometry args={[0.05, 0.36, 0.05]} />
          </mesh>
          <mesh material={m.graphite} position={[x, 0.015, 0]}>
            <boxGeometry args={[0.08, 0.03, 0.44]} />
          </mesh>
        </group>
      ))}
      <object3D name={anchorName("hull")} position={[0, Y + 0.2, 0]} />
    </group>
  );
}

function Thrusters(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.thrusters ?? "rest");
  return (
    <group {...partHandlers("thrusters", props)}>
      {[0.26, -0.26].map((z) => (
        <group key={z} position={[-0.34, Y, z]} rotation={[0, Math.PI / 2, 0]}>
          <mesh material={m.graphite} castShadow>
            <torusGeometry args={[0.085, 0.018, 12, 32]} />
          </mesh>
          {[0, Math.PI / 3, (2 * Math.PI) / 3].map((a) => (
            <mesh key={a} material={m.accent} rotation={[0, 0, a]}>
              <boxGeometry args={[0.15, 0.022, 0.01]} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh material={m.graphite} position={[-0.34, Y, 0]}>
        <boxGeometry args={[0.05, 0.03, 0.36]} />
      </mesh>
      <object3D name={anchorName("thrusters")} position={[-0.34, Y + 0.08, 0.32]} />
    </group>
  );
}

function Sensors(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.sensors ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("sensors", props)}>
      <mesh material={g.visor} position={[0.44, Y + 0.02, 0]}>
        <sphereGeometry args={[0.105, 32, 20]} />
      </mesh>
      {/* a sonar block under the nose */}
      <mesh material={m.graphite} position={[0.3, Y - 0.19, 0]}>
        <boxGeometry args={[0.14, 0.05, 0.12]} />
      </mesh>
      <object3D name={anchorName("sensors")} position={[0.55, Y + 0.05, 0]} />
    </group>
  );
}

function Lights(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.lights ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("lights", props)}>
      {[0.2, -0.2].map((z) => (
        <group key={z} position={[0.3, Y + 0.06, z]} rotation={[0, 0, Math.PI / 2]}>
          <mesh material={m.graphite}>
            <cylinderGeometry args={[0.035, 0.035, 0.1, 20]} />
          </mesh>
          <mesh material={g.amber} position={[0, -0.052, 0]}>
            <cylinderGeometry args={[0.028, 0.028, 0.006, 20]} />
          </mesh>
        </group>
      ))}
      <object3D name={anchorName("lights")} position={[0.36, Y + 0.1, 0.24]} />
    </group>
  );
}

function Link(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.link ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("link", props)}>
      {/* a socket for a cable, and a short mast for the surface */}
      <mesh material={m.graphite} position={[-0.16, Y + 0.18, 0]}>
        <cylinderGeometry args={[0.03, 0.04, 0.05, 20]} />
      </mesh>
      <mesh material={m.graphite} position={[-0.28, Y + 0.25, 0]}>
        <cylinderGeometry args={[0.008, 0.012, 0.2, 12]} />
      </mesh>
      <mesh material={g.teal} position={[-0.28, Y + 0.355, 0]}>
        <sphereGeometry args={[0.016, 16, 12]} />
      </mesh>
      <object3D name={anchorName("link")} position={[-0.28, Y + 0.4, 0]} />
    </group>
  );
}
