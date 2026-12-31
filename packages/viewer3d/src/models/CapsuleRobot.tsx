import { useRoundedBox } from "./geometry";
import { useGlowMaterials, usePartMaterials } from "./materials";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative in-body capsule robot, drawn many times larger than life: a rounded
 * capsule on a stand with a clear camera end, a magnet band, a small chamber, and the doctor's
 * control unit beside it. Built from primitives for this project; not a model of any real
 * device. Parts: shell, camera, drive, chamber, control.
 */
export function CapsuleRobot(props: ModelProps) {
  return (
    <group>
      <Shell {...props} />
      <Camera {...props} />
      <Drive {...props} />
      <Chamber {...props} />
      <Control {...props} />
    </group>
  );
}

const Y = 0.55;
const R = 0.17;

function Shell(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.shell ?? "rest");
  return (
    <group {...partHandlers("shell", props)}>
      <mesh material={m.shell} position={[0.05, Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[R, R, 0.26, 40]} />
      </mesh>
      {/* a display stand: the capsule is shown greatly enlarged */}
      <mesh material={m.graphite} position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.02, 0.03, 0.36, 20]} />
      </mesh>
      <mesh material={m.graphite} position={[0, 0.015, 0]}>
        <cylinderGeometry args={[0.16, 0.18, 0.03, 40]} />
      </mesh>
      <object3D name={anchorName("shell")} position={[0.05, Y + 0.2, 0]} />
    </group>
  );
}

function Camera(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.camera ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("camera", props)}>
      <mesh material={g.visor} position={[0.18, Y, 0]}>
        <sphereGeometry args={[R - 0.004, 40, 24]} />
      </mesh>
      <mesh material={m.graphite} position={[0.345, Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 0.02, 24]} />
      </mesh>
      {[0.075, -0.075].map((z) => (
        <mesh key={z} material={g.amber} position={[0.325, Y, z]}>
          <sphereGeometry args={[0.014, 14, 10]} />
        </mesh>
      ))}
      <object3D name={anchorName("camera")} position={[0.38, Y + 0.05, 0]} />
    </group>
  );
}

function Drive(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.drive ?? "rest");
  return (
    <group {...partHandlers("drive", props)}>
      <mesh material={m.accent} position={[-0.115, Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[R + 0.006, R + 0.006, 0.07, 40]} />
      </mesh>
      <object3D name={anchorName("drive")} position={[-0.115, Y + 0.12, 0.15]} />
    </group>
  );
}

function Chamber(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.chamber ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("chamber", props)}>
      <mesh material={m.graphite} position={[-0.215, Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[R + 0.002, R + 0.002, 0.13, 40]} />
      </mesh>
      <mesh material={m.graphite} position={[-0.28, Y, 0]} castShadow>
        <sphereGeometry args={[R + 0.002, 40, 24]} />
      </mesh>
      <mesh material={g.teal} position={[-0.215, Y + 0.02, R]}>
        <sphereGeometry args={[0.022, 16, 12]} />
      </mesh>
      <object3D name={anchorName("chamber")} position={[-0.24, Y - 0.05, 0.19]} />
    </group>
  );
}

function Control(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.control ?? "rest");
  const g = useGlowMaterials(props.glow);
  const desk = useRoundedBox(0.3, 0.05, 0.22, 0.02, 3);
  return (
    <group {...partHandlers("control", props)}>
      <mesh geometry={desk} material={m.shell} position={[-0.1, 0.12, 0.55]} castShadow />
      <mesh material={m.graphite} position={[-0.1, 0.05, 0.55]}>
        <boxGeometry args={[0.2, 0.1, 0.14]} />
      </mesh>
      <mesh material={m.graphite} position={[-0.02, 0.18, 0.55]}>
        <cylinderGeometry args={[0.01, 0.014, 0.08, 12]} />
      </mesh>
      <mesh material={m.accent} position={[-0.02, 0.23, 0.55]}>
        <sphereGeometry args={[0.024, 16, 12]} />
      </mesh>
      <mesh material={g.blue} position={[-0.17, 0.147, 0.55]}>
        <boxGeometry args={[0.1, 0.004, 0.14]} />
      </mesh>
      <object3D name={anchorName("control")} position={[-0.02, 0.29, 0.55]} />
    </group>
  );
}
