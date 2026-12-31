import { useRoundedBox } from "./geometry";
import { useGlowMaterials, usePartMaterials } from "./materials";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative planetary rover: a flat body on four open wheels, a camera mast, a
 * short arm, a tilted dish and a deck of solar cells. Built from primitives for this project;
 * not a model of any real mission. Parts: wheels, body, mast, arm, antenna.
 */
export function PlanetaryRover(props: ModelProps) {
  return (
    <group>
      <Wheels {...props} />
      <Body {...props} />
      <Mast {...props} />
      <Arm {...props} />
      <Antenna {...props} />
    </group>
  );
}

const DECK = 0.46;

function Wheels(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.wheels ?? "rest");
  const r = 0.15;
  return (
    <group {...partHandlers("wheels", props)}>
      {[0.32, -0.32].flatMap((x) =>
        [0.34, -0.34].map((z) => (
          <group key={`${x}${z}`}>
            <group position={[x, r, z]}>
              <mesh material={m.graphite} castShadow>
                <torusGeometry args={[r - 0.025, 0.025, 12, 32]} />
              </mesh>
              {[0, Math.PI / 3, (2 * Math.PI) / 3].map((a) => (
                <mesh key={a} material={m.joint} rotation={[0, 0, a]}>
                  <boxGeometry args={[2 * r - 0.05, 0.018, 0.03]} />
                </mesh>
              ))}
            </group>
            <mesh material={m.graphite} position={[x * 0.8, 0.27, z * 0.86]} rotation={[0, 0, x > 0 ? 0.5 : -0.5]}>
              <boxGeometry args={[0.03, 0.28, 0.03]} />
            </mesh>
          </group>
        )),
      )}
      <object3D name={anchorName("wheels")} position={[0.32, 0.2, 0.42]} />
    </group>
  );
}

function Body(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.body ?? "rest");
  const box = useRoundedBox(0.66, 0.16, 0.46, 0.03, 4);
  return (
    <group {...partHandlers("body", props)}>
      <mesh geometry={box} material={m.shell} position={[0, DECK - 0.08, 0]} castShadow />
      {/* solar cells on the deck */}
      {[-0.2, 0].map((x) => (
        <mesh key={x} material={m.accent} position={[x, DECK + 0.006, 0]}>
          <boxGeometry args={[0.18, 0.008, 0.4]} />
        </mesh>
      ))}
      <object3D name={anchorName("body")} position={[-0.05, DECK + 0.04, 0.2]} />
    </group>
  );
}

function Mast(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.mast ?? "rest");
  const g = useGlowMaterials(props.glow);
  const head = useRoundedBox(0.09, 0.08, 0.22, 0.02, 3);
  return (
    <group {...partHandlers("mast", props)}>
      <mesh material={m.graphite} position={[0.22, DECK + 0.18, -0.12]}>
        <cylinderGeometry args={[0.018, 0.024, 0.36, 16]} />
      </mesh>
      <mesh geometry={head} material={m.shell} position={[0.22, DECK + 0.4, -0.12]} castShadow />
      {[-0.06, 0.06].map((dz) => (
        <mesh key={dz} material={g.visor} position={[0.268, DECK + 0.4, -0.12 + dz]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.026, 0.026, 0.01, 20]} />
        </mesh>
      ))}
      <object3D name={anchorName("mast")} position={[0.24, DECK + 0.48, -0.12]} />
    </group>
  );
}

function Arm(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.arm ?? "rest");
  return (
    <group {...partHandlers("arm", props)}>
      <mesh material={m.joint} position={[0.35, DECK - 0.06, 0.1]}>
        <sphereGeometry args={[0.035, 20, 14]} />
      </mesh>
      <mesh material={m.accent} position={[0.44, DECK - 0.01, 0.1]} rotation={[0, 0, 0.5]}>
        <boxGeometry args={[0.2, 0.03, 0.035]} />
      </mesh>
      <mesh material={m.joint} position={[0.53, DECK + 0.035, 0.1]}>
        <sphereGeometry args={[0.028, 20, 14]} />
      </mesh>
      <mesh material={m.accent} position={[0.56, DECK - 0.08, 0.1]} rotation={[0, 0, 0.25]}>
        <boxGeometry args={[0.028, 0.22, 0.032]} />
      </mesh>
      <mesh material={m.graphite} position={[0.585, DECK - 0.2, 0.1]}>
        <cylinderGeometry args={[0.045, 0.045, 0.06, 20]} />
      </mesh>
      <object3D name={anchorName("arm")} position={[0.6, DECK - 0.05, 0.14]} />
    </group>
  );
}

function Antenna(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.antenna ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("antenna", props)}>
      <mesh material={m.graphite} position={[-0.26, DECK + 0.07, 0.14]}>
        <cylinderGeometry args={[0.012, 0.012, 0.14, 12]} />
      </mesh>
      <group position={[-0.26, DECK + 0.16, 0.14]} rotation={[0, 0, 0.6]}>
        <mesh material={m.shell} castShadow>
          <cylinderGeometry args={[0.11, 0.05, 0.03, 32]} />
        </mesh>
        <mesh material={g.teal} position={[0, 0.05, 0]}>
          <sphereGeometry args={[0.012, 12, 10]} />
        </mesh>
      </group>
      <object3D name={anchorName("antenna")} position={[-0.28, DECK + 0.28, 0.14]} />
    </group>
  );
}
