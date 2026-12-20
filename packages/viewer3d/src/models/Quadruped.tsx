import { useGlowMaterials, usePartMaterials } from "./materials";
import { useRoundedBox } from "./geometry";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative four-legged robot, built from primitives for this project. Not a
 * model of any real product. Parts: body, legs, sensors, payload, operator.
 * Shown standing still: no motion is implied.
 */
export function Quadruped(props: ModelProps) {
  return (
    <group>
      <Operator {...props} />
      <group position={[0.05, 0, 0]}>
        <Body {...props} />
        <Legs {...props} />
        <Sensors {...props} />
        <Payload {...props} />
      </group>
    </group>
  );
}

const HIP_Y = 0.5;
const HIPS = [
  [0.32, 0.17],
  [0.32, -0.17],
  [-0.32, 0.17],
  [-0.32, -0.17],
] as const;

function Body(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.body ?? "rest");
  const g = useGlowMaterials(props.glow);
  const shell = useRoundedBox(0.86, 0.18, 0.3, 0.06, 4);
  const side = useRoundedBox(0.6, 0.1, 0.02, 0.01, 2);
  return (
    <group {...partHandlers("body", props)}>
      <mesh geometry={shell} material={m.shell} position={[0, 0.56, 0]} castShadow />
      {[0.155, -0.155].map((z) => (
        <mesh key={z} geometry={side} material={m.graphite} position={[0, 0.55, z]} />
      ))}
      <mesh material={g.teal} position={[-0.1, 0.56, 0.167]}>
        <boxGeometry args={[0.3, 0.012, 0.004]} />
      </mesh>
      <object3D name={anchorName("body")} position={[-0.15, 0.6, 0.2]} />
    </group>
  );
}

function Legs(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.legs ?? "rest");
  const upper = useRoundedBox(0.07, 0.26, 0.07, 0.03, 3);
  const lower = useRoundedBox(0.05, 0.26, 0.05, 0.02, 3);
  return (
    <group {...partHandlers("legs", props)}>
      {HIPS.map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, HIP_Y, z]}>
          {/* hip */}
          <mesh material={m.graphite} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 0.09, 24]} />
          </mesh>
          {/* thigh, then shin: knees point backwards, like most legged robots */}
          <group rotation={[0, 0, 0.3]}>
            <mesh geometry={upper} material={m.shell} position={[0, -0.12, 0]} castShadow />
            <group position={[0, -0.24, 0]} rotation={[0, 0, -0.6]}>
              <mesh material={m.graphite} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 0.08, 20]} />
              </mesh>
              <mesh geometry={lower} material={m.graphite} position={[0, -0.12, 0]} castShadow />
              <mesh material={m.joint} position={[0, -0.25, 0]}>
                <sphereGeometry args={[0.035, 18, 12]} />
              </mesh>
            </group>
          </group>
        </group>
      ))}
      <object3D name={anchorName("legs")} position={[0.36, 0.25, 0.26]} />
    </group>
  );
}

function Sensors(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.sensors ?? "rest");
  const g = useGlowMaterials(props.glow);
  const head = useRoundedBox(0.1, 0.13, 0.26, 0.03, 3);
  return (
    <group position={[0.46, 0.56, 0]} {...partHandlers("sensors", props)}>
      <mesh geometry={head} material={m.graphite} castShadow />
      {[0.065, -0.065].map((z) => (
        <mesh key={z} material={g.visor} position={[0.051, 0.01, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.026, 0.026, 0.006, 20]} />
        </mesh>
      ))}
      <mesh material={g.blue} position={[0.052, -0.04, 0]}>
        <boxGeometry args={[0.003, 0.008, 0.16]} />
      </mesh>
      <object3D name={anchorName("sensors")} position={[0.1, 0.06, 0]} />
    </group>
  );
}

function Payload(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.payload ?? "rest");
  const g = useGlowMaterials(props.glow);
  const box = useRoundedBox(0.26, 0.08, 0.18, 0.02, 3);
  return (
    <group {...partHandlers("payload", props)}>
      {/* mounting rails along the back */}
      {[0.08, -0.08].map((z) => (
        <mesh key={z} material={m.graphite} position={[-0.02, 0.66, z]}>
          <boxGeometry args={[0.62, 0.015, 0.025]} />
        </mesh>
      ))}
      <mesh geometry={box} material={m.accent} position={[-0.12, 0.71, 0]} castShadow />
      <mesh material={m.graphite} position={[-0.12, 0.78, 0]}>
        <cylinderGeometry args={[0.05, 0.055, 0.06, 28]} />
      </mesh>
      <mesh material={g.teal} position={[-0.12, 0.785, 0]}>
        <cylinderGeometry args={[0.052, 0.052, 0.008, 28]} />
      </mesh>
      <object3D name={anchorName("payload")} position={[-0.12, 0.86, 0]} />
    </group>
  );
}

function Operator(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.operator ?? "rest");
  const g = useGlowMaterials(props.glow);
  const tablet = useRoundedBox(0.26, 0.17, 0.025, 0.02, 3);
  return (
    <group position={[-0.55, 0, 0.75]} rotation={[0, 0.5, 0]} {...partHandlers("operator", props)}>
      <mesh material={m.graphite} position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.6, 12]} />
      </mesh>
      <mesh material={m.graphite} position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.12, 0.13, 0.02, 28]} />
      </mesh>
      <group position={[0, 0.66, 0]} rotation={[-0.5, 0, 0]}>
        <mesh geometry={tablet} material={m.shell} />
        <mesh material={g.blue} position={[0, 0, 0.014]}>
          <boxGeometry args={[0.2, 0.12, 0.002]} />
        </mesh>
        <mesh material={g.amber} position={[0.1, 0.06, 0.016]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.01, 16]} />
        </mesh>
      </group>
      <object3D name={anchorName("operator")} position={[0, 0.8, 0.05]} />
    </group>
  );
}
