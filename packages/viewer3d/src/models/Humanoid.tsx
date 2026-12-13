import type { Ref } from "react";
import type { Group } from "three";
import { useGlowMaterials, usePartMaterials } from "./materials";
import { useRoundedBox } from "./geometry";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative humanoid, built from primitives for this project. It is not a model
 * of any real product and must always be shown with the "Illustrative model" fidelity label
 * (design_system.md §5.13 variants). Height about 1.75 units, feet at y = 0, facing +z.
 * Parts: head, communication, processing, interface, arms, legs.
 */
export { HUMANOID_PARTS } from "../parts";

export function Humanoid(props: ModelProps & { headRef?: Ref<Group> }) {
  return (
    <group>
      <Head {...props} />
      <Torso {...props} />
      <Communication {...props} />
      <Interface {...props} />
      <Arm side={1} {...props} />
      <Arm side={-1} {...props} />
      <Legs {...props} />
    </group>
  );
}

function Head(props: ModelProps & { headRef?: Ref<Group> }) {
  const m = usePartMaterials(props.partStates?.head ?? "rest");
  const g = useGlowMaterials(props.glow);
  const skull = useRoundedBox(0.25, 0.27, 0.25, 0.1, 5);
  const visor = useRoundedBox(0.205, 0.095, 0.03, 0.03, 3);
  return (
    <group position={[0, 1.485, 0]}>
      {/* neck */}
      <mesh material={m.joint} position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.045, 0.055, 0.09, 20]} />
      </mesh>
      <group ref={props.headRef ?? null} position={[0, 0.07, 0]} {...partHandlers("head", props)}>
        <mesh geometry={skull} material={m.shell} position={[0, 0.13, 0]} castShadow />
        <mesh geometry={visor} material={g.visor} position={[0, 0.145, 0.118]} />
        {/* perception light: a soft eye strip behind the visor */}
        <mesh material={g.teal} position={[0, 0.148, 0.134]}>
          <boxGeometry args={[0.13, 0.012, 0.004]} />
        </mesh>
        {/* side sensor housings */}
        {[1, -1].map((s) => (
          <group key={s} position={[s * 0.128, 0.13, 0]} rotation={[0, 0, Math.PI / 2]}>
            <mesh material={m.graphite}>
              <cylinderGeometry args={[0.038, 0.038, 0.03, 24]} />
            </mesh>
            <mesh material={g.blue} position={[0, s * 0.016, 0]}>
              <torusGeometry args={[0.024, 0.004, 8, 24]} />
            </mesh>
          </group>
        ))}
        {/* top camera bar */}
        <mesh material={m.graphite} position={[0, 0.268, 0.04]}>
          <boxGeometry args={[0.09, 0.012, 0.06]} />
        </mesh>
        <object3D name={anchorName("head")} position={[0, 0.16, 0.14]} />
      </group>
    </group>
  );
}

function Torso(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.processing ?? "rest");
  const g = useGlowMaterials(props.glow);
  const chest = useRoundedBox(0.4, 0.36, 0.23, 0.07, 5);
  const pelvis = useRoundedBox(0.3, 0.13, 0.18, 0.05, 4);
  return (
    <group {...partHandlers("processing", props)}>
      <mesh geometry={chest} material={m.shell} position={[0, 1.26, 0]} castShadow />
      {/* graphite core band: where computing and batteries sit in many humanoids */}
      <mesh material={m.graphite} position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.14, 0.12, 0.08, 28]} />
      </mesh>
      <mesh material={m.joint} position={[0, 1.02, 0]}>
        <cylinderGeometry args={[0.09, 0.1, 0.1, 24]} />
      </mesh>
      <mesh geometry={pelvis} material={m.shell} position={[0, 0.93, 0]} castShadow />
      {/* side vents with a faint processing light */}
      {[1, -1].map((s) => (
        <mesh key={s} material={g.blue} position={[s * 0.201, 1.22, 0.02]}>
          <boxGeometry args={[0.004, 0.12, 0.012]} />
        </mesh>
      ))}
      <object3D name={anchorName("processing")} position={[-0.205, 1.18, 0.06]} />
    </group>
  );
}

function Communication(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.communication ?? "rest");
  const g = useGlowMaterials(props.glow);
  const pack = useRoundedBox(0.26, 0.24, 0.09, 0.035, 4);
  return (
    <group position={[0, 1.28, -0.155]} {...partHandlers("communication", props)}>
      <mesh geometry={pack} material={m.graphite} castShadow />
      {[1, -1].map((s) => (
        <group key={s} position={[s * 0.09, 0.14, -0.01]}>
          <mesh material={m.joint}>
            <cylinderGeometry args={[0.008, 0.01, 0.07, 10]} />
          </mesh>
          <mesh material={g.blue} position={[0, 0.04, 0]}>
            <sphereGeometry args={[0.012, 12, 12]} />
          </mesh>
        </group>
      ))}
      <mesh material={g.teal} position={[0, -0.06, -0.047]}>
        <boxGeometry args={[0.12, 0.01, 0.004]} />
      </mesh>
      <object3D name={anchorName("communication")} position={[0, 0.02, -0.06]} />
    </group>
  );
}

function Interface(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.interface ?? "rest");
  const g = useGlowMaterials(props.glow);
  const panel = useRoundedBox(0.16, 0.1, 0.02, 0.02, 3);
  return (
    <group position={[0, 1.31, 0.118]} {...partHandlers("interface", props)}>
      <mesh geometry={panel} material={m.accent} />
      <mesh material={g.amber} position={[0, 0, 0.012]}>
        <torusGeometry args={[0.03, 0.006, 10, 36]} />
      </mesh>
      <mesh material={g.amber} position={[0, 0, 0.012]}>
        <circleGeometry args={[0.012, 20]} />
      </mesh>
      <object3D name={anchorName("interface")} position={[0, 0, 0.03]} />
    </group>
  );
}

function Arm({ side, ...props }: ModelProps & { side: 1 | -1 }) {
  const m = usePartMaterials(props.partStates?.arms ?? "rest");
  const hand = useRoundedBox(0.075, 0.1, 0.045, 0.018, 3);
  return (
    <group
      position={[side * 0.255, 1.39, 0]}
      rotation={[0, 0, side * 0.12]}
      {...partHandlers("arms", props)}
    >
      <mesh material={m.shell} castShadow>
        <sphereGeometry args={[0.078, 24, 24]} />
      </mesh>
      <mesh material={m.shell} position={[0, -0.16, 0]} castShadow>
        <capsuleGeometry args={[0.052, 0.2, 8, 16]} />
      </mesh>
      <group position={[0, -0.31, 0]} rotation={[-0.38, 0, 0]}>
        <mesh material={m.joint}>
          <sphereGeometry args={[0.052, 20, 20]} />
        </mesh>
        <mesh material={m.shell} position={[0, -0.14, 0]} castShadow>
          <capsuleGeometry args={[0.047, 0.18, 8, 16]} />
        </mesh>
        <mesh material={m.joint} position={[0, -0.255, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.03, 16]} />
        </mesh>
        <mesh geometry={hand} material={m.graphite} position={[0, -0.32, 0]} castShadow />
        <mesh
          material={m.graphite}
          position={[side * -0.04, -0.3, 0.015]}
          rotation={[0, 0, side * 0.5]}
        >
          <capsuleGeometry args={[0.012, 0.04, 4, 8]} />
        </mesh>
        {side === 1 ? <object3D name={anchorName("arms")} position={[0.03, -0.02, 0.06]} /> : null}
      </group>
    </group>
  );
}

function Legs(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.legs ?? "rest");
  const foot = useRoundedBox(0.12, 0.07, 0.25, 0.03, 3);
  return (
    <group {...partHandlers("legs", props)}>
      {[1, -1].map((side) => (
        <group key={side} position={[side * 0.11, 0, 0]}>
          <mesh material={m.joint} position={[0, 0.875, 0]}>
            <sphereGeometry args={[0.07, 20, 20]} />
          </mesh>
          <mesh material={m.shell} position={[0, 0.7, 0]} castShadow>
            <capsuleGeometry args={[0.078, 0.26, 8, 16]} />
          </mesh>
          <mesh material={m.graphite} position={[0, 0.5, 0.01]}>
            <sphereGeometry args={[0.07, 20, 20]} />
          </mesh>
          <mesh material={m.shell} position={[0, 0.3, 0]} castShadow>
            <capsuleGeometry args={[0.063, 0.28, 8, 16]} />
          </mesh>
          <mesh material={m.joint} position={[0, 0.1, 0]}>
            <sphereGeometry args={[0.048, 16, 16]} />
          </mesh>
          <mesh geometry={foot} material={m.graphite} position={[0, 0.035, 0.035]} castShadow />
          {side === 1 ? <object3D name={anchorName("legs")} position={[0.02, 0.5, 0.08]} /> : null}
        </group>
      ))}
    </group>
  );
}
