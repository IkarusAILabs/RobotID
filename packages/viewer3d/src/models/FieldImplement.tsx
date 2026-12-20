import { useGlowMaterials, usePartMaterials } from "./materials";
import { useRoundedBox } from "./geometry";
import { anchorName, partHandlers, type ModelProps } from "./types";

/**
 * An ORIGINAL illustrative towed field implement: a wide frame that a tractor pulls over crop
 * beds, with enclosed treatment units and downward cameras. Built from primitives for this
 * project; not a model of any real product. Parts: hitch, frame, wheels, cameras, units.
 * Shown parked, unhitched: no work is implied.
 */
export function FieldImplement(props: ModelProps) {
  return (
    <group>
      <Hitch {...props} />
      <Frame {...props} />
      <Wheels {...props} />
      <Cameras {...props} />
      <Units {...props} />
    </group>
  );
}

const WIDTH = 1.5;
const FRAME_Y = 0.5;
const UNIT_Z = [-0.54, -0.18, 0.18, 0.54];

function Hitch(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.hitch ?? "rest");
  return (
    <group {...partHandlers("hitch", props)}>
      {/* an A-frame drawbar pointing to where a tractor would attach, resting on a stand */}
      {[0.2, -0.2].map((z) => (
        <mesh key={z} material={m.graphite} position={[0.42, FRAME_Y - 0.05, z / 2]} rotation={[0, z > 0 ? 0.42 : -0.42, 0]}>
          <boxGeometry args={[0.5, 0.04, 0.04]} />
        </mesh>
      ))}
      <mesh material={m.joint} position={[0.66, FRAME_Y - 0.05, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.06, 16]} />
      </mesh>
      <mesh material={m.graphite} position={[0.6, (FRAME_Y - 0.05) / 2, 0]}>
        <boxGeometry args={[0.03, FRAME_Y - 0.05, 0.03]} />
      </mesh>
      <object3D name={anchorName("hitch")} position={[0.68, FRAME_Y + 0.05, 0]} />
    </group>
  );
}

function Frame(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.frame ?? "rest");
  const hood = useRoundedBox(0.44, 0.18, WIDTH, 0.04, 4);
  return (
    <group {...partHandlers("frame", props)}>
      <mesh geometry={hood} material={m.shell} position={[0, FRAME_Y + 0.12, 0]} castShadow />
      <mesh material={m.graphite} position={[0.17, FRAME_Y, 0]}>
        <boxGeometry args={[0.06, 0.06, WIDTH + 0.1]} />
      </mesh>
      <object3D name={anchorName("frame")} position={[-0.05, FRAME_Y + 0.28, 0.5]} />
    </group>
  );
}

function Wheels(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.wheels ?? "rest");
  const r = 0.2;
  return (
    <group {...partHandlers("wheels", props)}>
      {[WIDTH / 2 + 0.1, -(WIDTH / 2 + 0.1)].map((z) => (
        <group key={z}>
          <group position={[-0.1, r, z]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh material={m.joint} castShadow>
              <cylinderGeometry args={[r, r, 0.1, 32]} />
            </mesh>
            <mesh material={m.graphite} position={[0, z > 0 ? 0.051 : -0.051, 0]}>
              <cylinderGeometry args={[0.08, 0.08, 0.004, 20]} />
            </mesh>
          </group>
          <mesh material={m.graphite} position={[-0.1, (FRAME_Y + r) / 2 + 0.05, z]}>
            <boxGeometry args={[0.04, FRAME_Y - r + 0.1, 0.04]} />
          </mesh>
        </group>
      ))}
      <object3D name={anchorName("wheels")} position={[-0.1, 0.3, WIDTH / 2 + 0.2]} />
    </group>
  );
}

function Cameras(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.cameras ?? "rest");
  const g = useGlowMaterials(props.glow);
  return (
    <group {...partHandlers("cameras", props)}>
      {/* a camera bar at the front edge, looking down at the bed ahead of the units */}
      <mesh material={m.graphite} position={[0.24, FRAME_Y + 0.06, 0]}>
        <boxGeometry args={[0.05, 0.05, WIDTH - 0.1]} />
      </mesh>
      {UNIT_Z.map((z) => (
        <mesh key={z} material={g.visor} position={[0.24, FRAME_Y + 0.03, z]}>
          <cylinderGeometry args={[0.02, 0.02, 0.006, 16]} />
        </mesh>
      ))}
      <object3D name={anchorName("cameras")} position={[0.3, FRAME_Y + 0.08, -0.5]} />
    </group>
  );
}

function Units(props: ModelProps) {
  const m = usePartMaterials(props.partStates?.units ?? "rest");
  const g = useGlowMaterials(props.glow);
  const unit = useRoundedBox(0.3, 0.2, 0.26, 0.03, 3);
  return (
    <group {...partHandlers("units", props)}>
      {/* enclosed treatment units hanging under the hood, with a light strip that shows status */}
      {UNIT_Z.map((z) => (
        <group key={z}>
          <mesh geometry={unit} material={m.accent} position={[0, FRAME_Y - 0.1, z]} castShadow />
          <mesh material={g.amber} position={[0.151, FRAME_Y - 0.06, z]}>
            <boxGeometry args={[0.004, 0.02, 0.18]} />
          </mesh>
          {/* the skirt that closes the unit down to the ground */}
          <mesh material={m.joint} position={[0, FRAME_Y - 0.25, z]}>
            <boxGeometry args={[0.28, 0.1, 0.24]} />
          </mesh>
        </group>
      ))}
      <object3D name={anchorName("units")} position={[0.1, FRAME_Y - 0.15, -0.3]} />
    </group>
  );
}
