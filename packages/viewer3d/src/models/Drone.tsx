import { useGlowMaterials, usePartMaterials } from "./materials";
import { useRoundedBox } from "./geometry";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative multirotor drone with four rotors, built from primitives for this
 * project. Not a model of any real product. Parts: frame, rotors, sensors, payload, link.
 * Shown landed on its skids: no flight is implied.
 */
export function Drone(props: ModelProps) {
  return (
    <group>
      <Frame {...props} />
      <Rotors {...props} />
      <Sensors {...props} />
      <Payload {...props} />
      <Link {...props} />
    </group>
  );
}

const BODY_Y = 0.36;
const ARM = 0.46;
/** Rotor hubs at the ends of an X-shaped frame. */
const HUBS = [45, 135, 225, 315].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return [Math.cos(a) * ARM, Math.sin(a) * ARM] as [number, number];
});

/** The front-right hub, where the rotors hotspot sits (cos 45° × arm length). */
const FRONT_HUB = Math.SQRT1_2 * ARM;

function Frame(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.frame ?? "rest");
  const body = useRoundedBox(0.3, 0.11, 0.3, 0.04, 4);
  return (
    <group {...partHandlers("frame", props)}>
      <mesh geometry={body} material={m.shell} position={[0, BODY_Y, 0]} castShadow />
      {[45, 135].map((deg) => (
        <mesh key={deg} material={m.graphite} position={[0, BODY_Y + 0.02, 0]} rotation={[0, (deg * Math.PI) / 180, 0]}>
          <boxGeometry args={[ARM * 2, 0.025, 0.035]} />
        </mesh>
      ))}
      {/* landing skids */}
      {[0.14, -0.14].map((z) => (
        <group key={z}>
          <mesh material={m.joint} position={[0, 0.02, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, 0.42, 10]} />
          </mesh>
          {[0.1, -0.1].map((x) => (
            <mesh key={x} material={m.graphite} position={[x, 0.17, z]}>
              <cylinderGeometry args={[0.01, 0.01, 0.3, 8]} />
            </mesh>
          ))}
        </group>
      ))}
      <object3D name={anchorName("frame")} position={[0.12, BODY_Y + 0.08, 0.16]} />
    </group>
  );
}

function Rotors(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.rotors ?? "rest");
  return (
    <group {...partHandlers("rotors", props)}>
      {HUBS.map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, BODY_Y + 0.05, z]}>
          <mesh material={m.joint} castShadow>
            <cylinderGeometry args={[0.04, 0.045, 0.06, 20]} />
          </mesh>
          {/* propeller disc, drawn still and translucent-looking thin */}
          <mesh material={m.graphite} position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.004, 40]} />
          </mesh>
          <mesh material={m.joint} position={[0, 0.045, 0]}>
            <boxGeometry args={[0.38, 0.008, 0.03]} />
          </mesh>
        </group>
      ))}
      <object3D name={anchorName("rotors")} position={[FRONT_HUB, BODY_Y + 0.15, FRONT_HUB]} />
    </group>
  );
}

function Sensors(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.sensors ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("sensors", props)}>
      {/* front camera on a small gimbal under the nose */}
      <mesh material={m.graphite} position={[0.13, BODY_Y - 0.08, 0]}>
        <boxGeometry args={[0.03, 0.05, 0.03]} />
      </mesh>
      <mesh material={m.joint} position={[0.15, BODY_Y - 0.13, 0]}>
        <sphereGeometry args={[0.045, 20, 14]} />
      </mesh>
      <mesh material={g.visor} position={[0.19, BODY_Y - 0.13, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 0.01, 18]} />
      </mesh>
      {/* obstacle sensors front and back */}
      {[0.151, -0.151].map((x) => (
        <mesh key={x} material={g.blue} position={[x, BODY_Y, 0]}>
          <boxGeometry args={[0.004, 0.03, 0.12]} />
        </mesh>
      ))}
      <object3D name={anchorName("sensors")} position={[0.24, BODY_Y - 0.12, 0]} />
    </group>
  );
}

function Payload(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.payload ?? "rest");
  const tank = useRoundedBox(0.2, 0.12, 0.18, 0.04, 3);
  return (
    <group {...partHandlers("payload", props)}>
      <mesh geometry={tank} material={m.accent} position={[-0.03, BODY_Y - 0.13, 0]} castShadow />
      <object3D name={anchorName("payload")} position={[-0.05, BODY_Y - 0.15, 0.13]} />
    </group>
  );
}

function Link(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.link ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("link", props)}>
      {[0.07, -0.07].map((z) => (
        <mesh key={z} material={m.graphite} position={[-0.12, BODY_Y + 0.1, z]}>
          <cylinderGeometry args={[0.006, 0.006, 0.1, 8]} />
        </mesh>
      ))}
      <mesh material={g.teal} position={[0, BODY_Y + 0.058, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.004, 24]} />
      </mesh>
      <mesh material={g.amber} position={[-0.151, BODY_Y - 0.02, 0]}>
        <boxGeometry args={[0.004, 0.014, 0.08]} />
      </mesh>
      <object3D name={anchorName("link")} position={[-0.12, BODY_Y + 0.2, 0.07]} />
    </group>
  );
}
