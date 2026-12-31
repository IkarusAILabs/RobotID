import type { ModelId } from "@platform/viewer3d";

/**
 * Flat drawings of the illustrative models, matching packages/viewer3d. Used for the 2D
 * view of the explorer (design_system.md §5.13.5) and as the hero's poster and fallback.
 * Callout points are in each drawing's viewBox units and mirror the 3D anchors.
 */
export const FIGURE_VIEWBOX: Record<ModelId, { w: number; h: number }> = {
  humanoid: { w: 400, h: 600 },
  "industrial-arm": { w: 520, h: 400 },
  quadruped: { w: 520, h: 360 },
  "mobile-manipulator": { w: 560, h: 460 },
  "delivery-robot": { w: 460, h: 380 },
  drone: { w: 520, h: 340 },
  "field-robot": { w: 480, h: 360 },
  "floor-cleaner": { w: 480, h: 320 },
  "field-implement": { w: 560, h: 360 },
  "underwater-vehicle": { w: 520, h: 340 },
  "planetary-rover": { w: 520, h: 380 },
  "free-flyer": { w: 480, h: 400 },
  "capsule-robot": { w: 520, h: 360 },
  "personal-transporter": { w: 440, h: 460 },
};

export const FIGURE_CALLOUTS: Record<ModelId, Record<string, [number, number]>> = {
  humanoid: {
    head: [200, 50],
    arms: [290, 236],
    legs: [238, 410],
    processing: [140, 205],
    communication: [228, 124],
    interface: [200, 167],
  },
  "industrial-arm": {
    base: [300, 342],
    joints: [232, 92],
    wrist: [392, 72],
    gripper: [426, 128],
    controller: [80, 232],
    safety: [488, 262],
  },
  quadruped: {
    body: [260, 165],
    legs: [372, 282],
    sensors: [414, 160],
    payload: [240, 98],
    operator: [65, 188],
  },
  "mobile-manipulator": {
    base: [170, 392],
    mast: [155, 290],
    arm: [290, 240],
    gripper: [350, 330],
    perception: [165, 106],
  },
  "delivery-robot": {
    wheels: [210, 330],
    cargo: [215, 262],
    sensors: [330, 256],
    visibility: [152, 52],
    connectivity: [270, 194],
  },
  drone: {
    frame: [260, 150],
    rotors: [90, 104],
    sensors: [352, 214],
    payload: [240, 226],
    link: [205, 70],
  },
  "field-robot": {
    chassis: [230, 178],
    wheels: [345, 300],
    tool: [240, 310],
    guidance: [150, 62],
    safety: [404, 232],
  },
  "floor-cleaner": {
    body: [300, 232],
    brushes: [390, 282],
    sensors: [318, 196],
    dock: [110, 92],
    connectivity: [270, 214],
  },
  "field-implement": {
    hitch: [500, 214],
    frame: [270, 110],
    wheels: [90, 290],
    cameras: [372, 168],
    units: [250, 262],
  },
  "underwater-vehicle": {
    hull: [260, 112],
    thrusters: [112, 160],
    sensors: [424, 160],
    lights: [368, 118],
    link: [160, 56],
  },
  "planetary-rover": {
    wheels: [380, 306],
    body: [200, 196],
    mast: [348, 60],
    arm: [456, 206],
    antenna: [120, 118],
  },
  "free-flyer": {
    body: [240, 58],
    propulsion: [240, 170],
    cameras: [318, 112],
    gripper: [86, 190],
    screen: [334, 214],
  },
  "capsule-robot": {
    shell: [290, 96],
    camera: [410, 150],
    drive: [212, 96],
    chamber: [150, 150],
    control: [440, 254],
  },
  "personal-transporter": {
    seat: [150, 150],
    wheels: [150, 390],
    sensors: [312, 330],
    screen: [300, 176],
    stop: [236, 222],
  },
};

const SHELL = "#e9edf3";
const SHELL_SHADE = "#b9c3d3";
const GRAPHITE = "#2a3243";
const JOINT = "#151b27";
const TEAL = "#5fd0c2";
const AMBER = "#f2c77a";
const BLUE = "#7fb0ee";

/** Highlight ring drawn behind a part when it is selected in the 2D view. */
function hl(selected: string | null, part: string) {
  return selected === part ? { filter: "url(#fig-glow)" } : undefined;
}

export function HumanoidFigure({
  selected = null,
  className,
}: {
  selected?: string | null;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 400 600" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hf-shell" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={SHELL} />
          <stop offset="1" stopColor={SHELL_SHADE} />
        </linearGradient>
        <linearGradient
          id="hf-limb"
          gradientUnits="userSpaceOnUse"
          x1="100"
          y1="0"
          x2="300"
          y2="600"
        >
          <stop offset="0" stopColor={SHELL} />
          <stop offset="1" stopColor={SHELL_SHADE} />
        </linearGradient>
        <radialGradient id="hf-floor" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={BLUE} stopOpacity="0.35" />
          <stop offset="1" stopColor={BLUE} stopOpacity="0" />
        </radialGradient>
        <filter id="fig-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor={AMBER} floodOpacity="0.9" />
        </filter>
      </defs>
      <ellipse cx="200" cy="566" rx="150" ry="22" fill="url(#hf-floor)" />
      <ellipse cx="200" cy="566" rx="120" ry="14" fill="none" stroke={TEAL} strokeOpacity="0.35" />
      {/* communication: antenna nubs behind the shoulders */}
      <g style={hl(selected, "communication")}>
        {[173, 227].map((x) => (
          <g key={x}>
            <line
              x1={x}
              y1="136"
              x2={x}
              y2="120"
              stroke={JOINT}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle cx={x} cy="118" r="4.5" fill={BLUE} />
          </g>
        ))}
      </g>
      {/* legs */}
      <g style={hl(selected, "legs")}>
        {[167, 233].map((x) => (
          <g key={x}>
            <circle cx={x} cy="298" r="21" fill={JOINT} />
            <line
              x1={x}
              y1="314"
              x2={x}
              y2="388"
              stroke="url(#hf-limb)"
              strokeWidth="46"
              strokeLinecap="round"
            />
            <circle cx={x} cy="410" r="20" fill={GRAPHITE} />
            <line
              x1={x}
              y1="430"
              x2={x}
              y2="508"
              stroke="url(#hf-limb)"
              strokeWidth="37"
              strokeLinecap="round"
            />
            <circle cx={x} cy="530" r="13" fill={JOINT} />
            <rect x={x - 19} y="540" width="38" height="21" rx="7" fill={GRAPHITE} />
          </g>
        ))}
      </g>
      {/* arms */}
      <g style={hl(selected, "arms")}>
        {[
          { sx: 124, ex: 112, hx: 108 },
          { sx: 276, ex: 288, hx: 292 },
        ].map(({ sx, ex, hx }) => (
          <g key={sx}>
            <line
              x1={sx}
              y1="146"
              x2={ex}
              y2="232"
              stroke="url(#hf-limb)"
              strokeWidth="31"
              strokeLinecap="round"
            />
            <circle cx={ex} cy="236" r="16" fill={JOINT} />
            <line
              x1={ex}
              y1="244"
              x2={hx}
              y2="300"
              stroke="url(#hf-limb)"
              strokeWidth="27"
              strokeLinecap="round"
            />
            <rect x={hx - 12} y="306" width="24" height="34" rx="7" fill={GRAPHITE} />
            <circle cx={sx} cy="143" r="23" fill="url(#hf-shell)" />
          </g>
        ))}
      </g>
      {/* processing: torso, core band, pelvis, side vents */}
      <g style={hl(selected, "processing")}>
        <rect x="172" y="238" width="56" height="32" rx="10" fill={JOINT} />
        <rect x="157" y="218" width="86" height="26" rx="10" fill={GRAPHITE} />
        <rect x="155" y="262" width="90" height="40" rx="15" fill="url(#hf-shell)" />
        <rect x="140" y="128" width="120" height="108" rx="24" fill="url(#hf-shell)" />
        <rect x="138" y="176" width="3" height="36" rx="1.5" fill={BLUE} />
        <rect x="259" y="176" width="3" height="36" rx="1.5" fill={BLUE} />
      </g>
      {/* human interface: chest panel and amber ring */}
      <g style={hl(selected, "interface")}>
        <rect x="176" y="152" width="48" height="30" rx="9" fill="#3d6fae" />
        <circle cx="200" cy="167" r="9" fill="none" stroke={AMBER} strokeWidth="3" />
        <circle cx="200" cy="167" r="3.5" fill={AMBER} />
      </g>
      {/* head */}
      <g style={hl(selected, "head")}>
        <rect x="186" y="96" width="28" height="22" rx="6" fill={JOINT} />
        <rect x="162" y="14" width="76" height="82" rx="28" fill="url(#hf-shell)" />
        <rect x="155" y="44" width="10" height="22" rx="4" fill={GRAPHITE} />
        <rect x="235" y="44" width="10" height="22" rx="4" fill={GRAPHITE} />
        <rect x="169" y="37" width="62" height="28" rx="11" fill="#05080e" />
        <rect x="181" y="49" width="38" height="4" rx="2" fill={TEAL} />
      </g>
    </svg>
  );
}

export function ArmFigure({
  selected = null,
  className,
}: {
  selected?: string | null;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 520 400" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="af-shell" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={SHELL} />
          <stop offset="1" stopColor={SHELL_SHADE} />
        </linearGradient>
        <linearGradient
          id="af-limb"
          gradientUnits="userSpaceOnUse"
          x1="200"
          y1="0"
          x2="420"
          y2="300"
        >
          <stop offset="0" stopColor={SHELL} />
          <stop offset="1" stopColor={SHELL_SHADE} />
        </linearGradient>
        <filter id="fig-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor={AMBER} floodOpacity="0.9" />
        </filter>
      </defs>
      <line x1="10" y1="362" x2="510" y2="362" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "safety")}>
        <line
          x1="150"
          y1="366"
          x2="500"
          y2="366"
          stroke={AMBER}
          strokeWidth="3"
          strokeDasharray="10 7"
        />
        <rect x="482" y="196" width="12" height="166" rx="2" fill={GRAPHITE} />
        <rect x="486" y="208" width="4" height="142" fill={AMBER} />
      </g>
      <g style={hl(selected, "controller")}>
        <rect x="40" y="170" width="82" height="192" rx="6" fill={GRAPHITE} />
        <rect x="56" y="200" width="50" height="4" rx="2" fill={BLUE} />
        <rect x="112" y="226" width="34" height="50" rx="6" fill={SHELL} />
        <circle cx="129" cy="240" r="6" fill={AMBER} />
        <path d="M122 260 C 160 300, 200 330, 236 344" fill="none" stroke={JOINT} strokeWidth="3" />
      </g>
      <g style={hl(selected, "base")}>
        <rect x="228" y="334" width="144" height="28" rx="6" fill={GRAPHITE} />
        <rect x="250" y="282" width="100" height="54" rx="8" fill="url(#af-shell)" />
      </g>
      <g style={hl(selected, "joints")}>
        <circle cx="300" cy="252" r="34" fill={GRAPHITE} />
        <line
          x1="300"
          y1="252"
          x2="232"
          y2="92"
          stroke="url(#af-limb)"
          strokeWidth="44"
          strokeLinecap="round"
        />
        <circle cx="232" cy="92" r="26" fill={GRAPHITE} />
        <line
          x1="232"
          y1="92"
          x2="388"
          y2="72"
          stroke="url(#af-limb)"
          strokeWidth="34"
          strokeLinecap="round"
        />
      </g>
      <g style={hl(selected, "wrist")}>
        <circle cx="392" cy="72" r="19" fill={GRAPHITE} />
        <rect
          x="404"
          y="80"
          width="30"
          height="24"
          rx="6"
          fill="url(#af-shell)"
          transform="rotate(35 419 92)"
        />
      </g>
      <g style={hl(selected, "gripper")}>
        <rect x="408" y="104" width="38" height="12" rx="3" fill={GRAPHITE} />
        <rect x="410" y="114" width="8" height="28" rx="2" fill="#3d6fae" />
        <rect x="436" y="114" width="8" height="28" rx="2" fill="#3d6fae" />
      </g>
    </svg>
  );
}

const GLOW_FILTER = (
  <filter id="fig-glow" x="-30%" y="-30%" width="160%" height="160%">
    <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor={AMBER} floodOpacity="0.9" />
  </filter>
);

export function QuadrupedFigure({
  selected = null,
  className,
}: {
  selected?: string | null;
  className?: string;
}) {
  const hips = [170, 350];
  return (
    <svg viewBox="0 0 520 360" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="330" x2="510" y2="330" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "operator")}>
        <line x1="65" y1="200" x2="65" y2="330" stroke={GRAPHITE} strokeWidth="5" />
        <rect x="45" y="326" width="40" height="6" rx="3" fill={GRAPHITE} />
        <rect x="28" y="168" width="74" height="44" rx="6" fill={SHELL} transform="rotate(-12 65 190)" />
        <rect x="35" y="174" width="60" height="32" rx="3" fill={BLUE} transform="rotate(-12 65 190)" />
      </g>
      <g style={hl(selected, "legs")}>
        {hips.map((x) => (
          <g key={x}>
            <line x1={x} y1="172" x2={x + 22} y2="250" stroke={SHELL_SHADE} strokeWidth="16" strokeLinecap="round" />
            <line x1={x + 22} y1="250" x2={x - 4} y2="318" stroke={GRAPHITE} strokeWidth="11" strokeLinecap="round" />
            <circle cx={x} cy="172" r="13" fill={GRAPHITE} />
            <circle cx={x + 22} cy="250" r="9" fill={GRAPHITE} />
            <circle cx={x - 4} cy="320" r="8" fill={JOINT} />
          </g>
        ))}
      </g>
      <g style={hl(selected, "body")}>
        <rect x="130" y="138" width="262" height="52" rx="18" fill={SHELL} />
        <rect x="160" y="168" width="200" height="12" rx="4" fill={GRAPHITE} />
        <rect x="200" y="160" width="90" height="4" rx="2" fill={TEAL} />
      </g>
      <g style={hl(selected, "sensors")}>
        <rect x="386" y="138" width="40" height="46" rx="10" fill={GRAPHITE} />
        <circle cx="418" cy="154" r="6" fill={JOINT} stroke={BLUE} strokeWidth="1.5" />
        <rect x="408" y="172" width="16" height="3" rx="1.5" fill={BLUE} />
      </g>
      <g style={hl(selected, "payload")}>
        <rect x="160" y="130" width="200" height="6" rx="2" fill={GRAPHITE} />
        <rect x="200" y="106" width="84" height="26" rx="6" fill="#3d6fae" />
        <rect x="226" y="92" width="32" height="16" rx="4" fill={GRAPHITE} />
        <rect x="226" y="98" width="32" height="3" fill={TEAL} />
      </g>
    </svg>
  );
}

export function MobileManipulatorFigure({
  selected = null,
  className,
}: {
  selected?: string | null;
  className?: string;
}) {
  const boxes = [
    [380, 360],
    [380, 290],
    [455, 360],
  ] as const;
  return (
    <svg viewBox="0 0 560 460" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="432" x2="550" y2="432" stroke={TEAL} strokeOpacity="0.3" />
      {boxes.map(([x, y]) => (
        <rect key={`${x}:${y}`} x={x} y={y} width="70" height="70" rx="3" fill="#b98d5a" stroke="#8a6a44" />
      ))}
      <g style={hl(selected, "base")}>
        <rect x="60" y="352" width="220" height="64" rx="12" fill={GRAPHITE} />
        <rect x="66" y="346" width="208" height="8" rx="3" fill={SHELL} />
        <rect x="80" y="392" width="180" height="4" rx="2" fill={AMBER} />
        <circle cx="92" cy="418" r="14" fill={JOINT} />
        <circle cx="248" cy="418" r="14" fill={JOINT} />
      </g>
      <g style={hl(selected, "mast")}>
        <rect x="118" y="336" width="74" height="12" rx="4" fill={GRAPHITE} />
        <rect x="140" y="124" width="30" height="214" rx="6" fill={SHELL} />
      </g>
      <g style={hl(selected, "perception")}>
        <rect x="128" y="88" width="72" height="36" rx="8" fill={GRAPHITE} />
        <rect x="180" y="96" width="16" height="18" rx="2" fill={JOINT} stroke={BLUE} strokeWidth="1.5" />
      </g>
      <g style={hl(selected, "arm")}>
        <line x1="155" y1="210" x2="292" y2="242" stroke={SHELL_SHADE} strokeWidth="22" strokeLinecap="round" />
        <line x1="292" y1="242" x2="338" y2="328" stroke={SHELL} strokeWidth="18" strokeLinecap="round" />
        <circle cx="155" cy="210" r="17" fill={GRAPHITE} />
        <circle cx="292" cy="242" r="13" fill={GRAPHITE} />
      </g>
      <g style={hl(selected, "gripper")}>
        <rect x="336" y="300" width="14" height="60" rx="3" fill="#3d6fae" />
        {[310, 326, 342].map((y) => (
          <rect key={y} x="350" y={y} width="8" height="10" rx="2" fill={JOINT} />
        ))}
      </g>
    </svg>
  );
}

export function DeliveryRobotFigure({
  selected = null,
  className,
}: {
  selected?: string | null;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 460 380" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="352" x2="450" y2="352" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "visibility")}>
        <line x1="130" y1="204" x2="130" y2="40" stroke={GRAPHITE} strokeWidth="3" />
        <path d="M130 40 L172 50 L130 62 Z" fill={AMBER} />
        <rect x="94" y="282" width="6" height="10" rx="2" fill={AMBER} />
        <rect x="336" y="282" width="6" height="10" rx="2" fill={BLUE} />
      </g>
      <g style={hl(selected, "wheels")}>
        <rect x="120" y="308" width="180" height="6" rx="3" fill={GRAPHITE} />
        {[130, 210, 290].map((x) => (
          <g key={x}>
            <circle cx={x} cy="330" r="21" fill={JOINT} />
            <circle cx={x} cy="330" r="8" fill={GRAPHITE} />
          </g>
        ))}
      </g>
      <g style={hl(selected, "cargo")}>
        <rect x="100" y="218" width="236" height="94" rx="18" fill={SHELL} />
        <rect x="106" y="198" width="224" height="24" rx="10" fill={SHELL_SHADE} />
      </g>
      <g style={hl(selected, "sensors")}>
        <rect x="322" y="236" width="14" height="44" rx="4" fill={GRAPHITE} />
        {[244, 258, 272].map((y) => (
          <circle key={y} cx="329" cy={y} r="4" fill={JOINT} stroke={BLUE} strokeWidth="1" />
        ))}
      </g>
      <g style={hl(selected, "connectivity")}>
        <ellipse cx="270" cy="196" rx="20" ry="6" fill={GRAPHITE} />
        <ellipse cx="270" cy="193" rx="12" ry="3" fill={TEAL} />
      </g>
    </svg>
  );
}

export function DroneFigure({ selected = null, className }: { selected?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 520 340" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="312" x2="510" y2="312" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "frame")}>
        <rect x="120" y="138" width="280" height="10" rx="5" fill={GRAPHITE} />
        <rect x="196" y="126" width="128" height="40" rx="14" fill={SHELL} />
        {[210, 310].map((x) => (
          <g key={x}>
            <line x1={x} y1="166" x2={x - 10} y2="300" stroke={GRAPHITE} strokeWidth="5" />
            <rect x={x - 46} y="298" width="72" height="8" rx="4" fill={JOINT} />
          </g>
        ))}
      </g>
      <g style={hl(selected, "rotors")}>
        {[130, 390].map((x) => (
          <g key={x}>
            <rect x={x - 14} y="112" width="28" height="26" rx="6" fill={JOINT} />
            <ellipse cx={x} cy="106" rx="84" ry="9" fill={GRAPHITE} fillOpacity="0.55" />
            <rect x={x - 70} y="102" width="140" height="6" rx="3" fill={JOINT} />
          </g>
        ))}
      </g>
      <g style={hl(selected, "sensors")}>
        <rect x="318" y="168" width="10" height="20" fill={GRAPHITE} />
        <circle cx="330" cy="204" r="18" fill={JOINT} />
        <circle cx="342" cy="204" r="7" fill="#05080e" stroke={BLUE} strokeWidth="2" />
        <rect x="322" y="136" width="4" height="16" rx="2" fill={BLUE} />
      </g>
      <g style={hl(selected, "payload")}>
        <rect x="186" y="170" width="112" height="56" rx="16" fill="#3d6fae" />
      </g>
      <g style={hl(selected, "link")}>
        {[196, 214].map((x) => (
          <line key={x} x1={x} y1="126" x2={x} y2="84" stroke={GRAPHITE} strokeWidth="3" />
        ))}
        <rect x="236" y="122" width="48" height="4" rx="2" fill={TEAL} />
        <rect x="196" y="140" width="4" height="12" rx="2" fill={AMBER} />
      </g>
    </svg>
  );
}

export function FieldRobotFigure({ selected = null, className }: { selected?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 480 360" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="332" x2="470" y2="332" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "chassis")}>
        <rect x="90" y="150" width="300" height="96" rx="22" fill={SHELL} />
        <rect x="170" y="148" width="140" height="4" rx="2" fill={GRAPHITE} />
      </g>
      <g style={hl(selected, "wheels")}>
        {[130, 350].map((x) => (
          <g key={x}>
            <circle cx={x} cy="270" r="60" fill={JOINT} />
            <circle cx={x} cy="270" r="22" fill={GRAPHITE} />
          </g>
        ))}
      </g>
      <g style={hl(selected, "tool")}>
        <rect x="236" y="246" width="12" height="40" fill={GRAPHITE} />
        <rect x="200" y="282" width="84" height="10" rx="4" fill={GRAPHITE} />
        {[210, 238, 266].map((x) => (
          <path key={x} d={`M${x} 292 l8 0 l10 30 l-8 0 Z`} fill="#3d6fae" />
        ))}
      </g>
      <g style={hl(selected, "guidance")}>
        <line x1="150" y1="150" x2="150" y2="70" stroke={GRAPHITE} strokeWidth="5" />
        <ellipse cx="150" cy="66" rx="30" ry="9" fill={SHELL} stroke={SHELL_SHADE} />
        <rect x="384" y="170" width="14" height="30" rx="4" fill={GRAPHITE} />
        <circle cx="398" cy="185" r="6" fill="#05080e" stroke={BLUE} strokeWidth="2" />
      </g>
      <g style={hl(selected, "safety")}>
        <rect x="388" y="214" width="16" height="22" rx="6" fill={JOINT} />
        <circle cx="300" cy="140" r="12" fill={AMBER} stroke={GRAPHITE} strokeWidth="3" />
      </g>
    </svg>
  );
}

export function FloorCleanerFigure({ selected = null, className }: { selected?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 480 320" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="292" x2="470" y2="292" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "dock")}>
        <rect x="50" y="80" width="120" height="210" rx="18" fill={SHELL} />
        <rect x="166" y="150" width="4" height="80" fill={GRAPHITE} />
        <rect x="150" y="286" width="120" height="6" rx="3" fill={GRAPHITE} />
      </g>
      <g style={hl(selected, "body")}>
        <rect x="200" y="226" width="220" height="58" rx="26" fill={SHELL} />
        <rect x="218" y="222" width="150" height="6" rx="3" fill={SHELL_SHADE} />
        <circle cx="262" cy="284" r="10" fill={JOINT} />
        <circle cx="358" cy="284" r="10" fill={JOINT} />
      </g>
      <g style={hl(selected, "brushes")}>
        <rect x="290" y="286" width="90" height="6" rx="3" fill="#3d6fae" />
        <line x1="380" y1="290" x2="420" y2="284" stroke="#3d6fae" strokeWidth="3" />
        <line x1="380" y1="290" x2="410" y2="296" stroke="#3d6fae" strokeWidth="3" />
      </g>
      <g style={hl(selected, "sensors")}>
        <rect x="292" y="204" width="52" height="20" rx="8" fill={GRAPHITE} />
        <rect x="294" y="210" width="48" height="6" rx="3" fill="#05080e" />
        <circle cx="416" cy="252" r="5" fill="#05080e" stroke={BLUE} strokeWidth="2" />
      </g>
      <g style={hl(selected, "connectivity")}>
        <circle cx="250" cy="222" r="5" fill={TEAL} />
        <rect x="96" y="76" width="28" height="5" rx="2" fill={TEAL} />
      </g>
    </svg>
  );
}

export function FieldImplementFigure({ selected = null, className }: { selected?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 560 360" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="332" x2="550" y2="332" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "frame")}>
        <rect x="90" y="110" width="350" height="70" rx="16" fill={SHELL} />
        <rect x="90" y="176" width="370" height="12" rx="4" fill={GRAPHITE} />
      </g>
      <g style={hl(selected, "hitch")}>
        <path d="M440 188 L520 214 L440 200 Z" fill={GRAPHITE} />
        <circle cx="520" cy="214" r="9" fill={JOINT} />
        <rect x="506" y="214" width="6" height="118" fill={GRAPHITE} />
      </g>
      <g style={hl(selected, "wheels")}>
        <rect x="84" y="180" width="12" height="80" fill={GRAPHITE} />
        <circle cx="90" cy="290" r="42" fill={JOINT} />
        <circle cx="90" cy="290" r="16" fill={GRAPHITE} />
      </g>
      <g style={hl(selected, "cameras")}>
        <rect x="340" y="166" width="100" height="14" rx="4" fill={GRAPHITE} />
        {[356, 388, 420].map((x) => (
          <circle key={x} cx={x} cy="182" r="5" fill="#05080e" stroke={BLUE} strokeWidth="2" />
        ))}
      </g>
      <g style={hl(selected, "units")}>
        {[150, 230, 310].map((x) => (
          <g key={x}>
            <rect x={x} y="188" width="64" height="60" rx="10" fill="#3d6fae" />
            <rect x={x + 8} y="200" width="48" height="4" rx="2" fill={AMBER} />
            <rect x={x + 4} y="248" width="56" height="34" fill={JOINT} />
          </g>
        ))}
      </g>
    </svg>
  );
}

export function UnderwaterVehicleFigure({ selected = null, className }: { selected?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 520 340" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="312" x2="510" y2="312" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "hull")}>
        {[180, 330].map((x) => (
          <rect key={x} x={x} y="200" width="16" height="112" fill={GRAPHITE} />
        ))}
        <rect x="100" y="100" width="330" height="120" rx="60" fill={SHELL} />
        <rect x="190" y="100" width="14" height="120" fill="#3d6fae" />
        <rect x="320" y="100" width="14" height="120" fill="#3d6fae" />
      </g>
      <g style={hl(selected, "thrusters")}>
        <rect x="96" y="120" width="34" height="80" rx="10" fill={GRAPHITE} />
        <rect x="106" y="128" width="14" height="64" rx="7" fill="#3d6fae" />
      </g>
      <g style={hl(selected, "sensors")}>
        <path d="M378 104 Q434 110 434 160 Q434 210 378 216 Q398 160 378 104 Z" fill="#05080e" stroke={BLUE} strokeWidth="2" />
        <rect x="340" y="218" width="56" height="16" rx="4" fill={GRAPHITE} />
      </g>
      <g style={hl(selected, "lights")}>
        <rect x="346" y="108" width="40" height="20" rx="6" fill={GRAPHITE} />
        <rect x="384" y="111" width="6" height="14" rx="3" fill={AMBER} />
      </g>
      <g style={hl(selected, "link")}>
        <line x1="160" y1="102" x2="160" y2="62" stroke={GRAPHITE} strokeWidth="5" />
        <circle cx="160" cy="56" r="7" fill={TEAL} />
        <rect x="216" y="86" width="24" height="16" rx="4" fill={GRAPHITE} />
      </g>
    </svg>
  );
}

export function PlanetaryRoverFigure({ selected = null, className }: { selected?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 520 380" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="352" x2="510" y2="352" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "wheels")}>
        {[150, 370].map((x) => (
          <g key={x}>
            <line x1={x} y1="306" x2={x < 260 ? 200 : 320} y2="240" stroke={GRAPHITE} strokeWidth="10" />
            <circle cx={x} cy="306" r="40" fill="none" stroke={GRAPHITE} strokeWidth="12" />
            <path d={`M${x - 36} 306 H${x + 36} M${x} 270 V342`} stroke={JOINT} strokeWidth="6" />
          </g>
        ))}
      </g>
      <g style={hl(selected, "body")}>
        <rect x="110" y="196" width="300" height="60" rx="12" fill={SHELL} />
        <rect x="130" y="190" width="70" height="7" fill="#3d6fae" />
        <rect x="210" y="190" width="70" height="7" fill="#3d6fae" />
      </g>
      <g style={hl(selected, "mast")}>
        <rect x="342" y="84" width="12" height="112" fill={GRAPHITE} />
        <rect x="322" y="46" width="60" height="38" rx="8" fill={SHELL} stroke={SHELL_SHADE} />
        <circle cx="368" cy="65" r="9" fill="#05080e" stroke={BLUE} strokeWidth="2" />
      </g>
      <g style={hl(selected, "arm")}>
        <path d="M410 218 L456 192 L470 270" fill="none" stroke="#3d6fae" strokeWidth="12" strokeLinejoin="round" />
        <circle cx="456" cy="194" r="9" fill={JOINT} />
        <rect x="452" y="266" width="36" height="24" rx="6" fill={GRAPHITE} />
      </g>
      <g style={hl(selected, "antenna")}>
        <line x1="134" y1="190" x2="134" y2="146" stroke={GRAPHITE} strokeWidth="6" />
        <path d="M94 142 Q112 108 158 116 Z" fill={SHELL} stroke={SHELL_SHADE} />
        <circle cx="112" cy="106" r="5" fill={TEAL} />
      </g>
    </svg>
  );
}

export function FreeFlyerFigure({ selected = null, className }: { selected?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 480 400" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <g style={hl(selected, "body")}>
        <rect x="170" y="352" width="140" height="22" rx="8" fill={GRAPHITE} />
        <circle cx="240" cy="180" r="118" fill={SHELL} />
        <circle cx="240" cy="180" r="118" fill="none" stroke="#3d6fae" strokeWidth="16" />
      </g>
      <g style={hl(selected, "propulsion")}>
        <circle cx="240" cy="180" r="44" fill={GRAPHITE} />
        {[218, 236, 254].map((x) => (
          <rect key={x} x={x} y="152" width="8" height="56" rx="3" fill={JOINT} />
        ))}
      </g>
      <g style={hl(selected, "cameras")}>
        <rect x="300" y="96" width="34" height="34" rx="10" fill={GRAPHITE} />
        <circle cx="318" cy="112" r="9" fill="#05080e" stroke={BLUE} strokeWidth="2" />
      </g>
      <g style={hl(selected, "gripper")}>
        <rect x="92" y="184" width="34" height="14" fill={JOINT} />
        <path d="M94 180 H58 M94 202 H58" stroke="#3d6fae" strokeWidth="9" strokeLinecap="round" />
      </g>
      <g style={hl(selected, "screen")}>
        <rect x="318" y="192" width="30" height="50" rx="6" fill={GRAPHITE} />
        <rect x="328" y="200" width="6" height="34" rx="3" fill={TEAL} />
      </g>
    </svg>
  );
}

export function CapsuleRobotFigure({ selected = null, className }: { selected?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 520 360" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="332" x2="510" y2="332" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "shell")}>
        <rect x="256" y="200" width="14" height="124" fill={GRAPHITE} />
        <rect x="206" y="320" width="114" height="12" rx="6" fill={GRAPHITE} />
        <path d="M180 90 H340 V210 H180 A60 60 0 0 1 180 90 Z" fill={SHELL} />
      </g>
      <g style={hl(selected, "camera")}>
        <path d="M340 90 A60 60 0 0 1 340 210 Z" fill="#05080e" stroke={BLUE} strokeWidth="2" />
        <circle cx="390" cy="150" r="10" fill={GRAPHITE} />
        <circle cx="378" cy="118" r="5" fill={AMBER} />
        <circle cx="378" cy="182" r="5" fill={AMBER} />
      </g>
      <g style={hl(selected, "drive")}>
        <rect x="200" y="86" width="26" height="128" rx="4" fill="#3d6fae" />
      </g>
      <g style={hl(selected, "chamber")}>
        <path d="M194 90 V210 H180 A60 60 0 0 1 180 90 Z" fill={GRAPHITE} />
        <circle cx="150" cy="150" r="9" fill={TEAL} />
      </g>
      <g style={hl(selected, "control")}>
        <rect x="380" y="282" width="80" height="50" fill={GRAPHITE} />
        <rect x="360" y="268" width="120" height="18" rx="7" fill={SHELL} />
        <rect x="372" y="264" width="42" height="5" rx="2" fill={BLUE} />
        <line x1="440" y1="268" x2="440" y2="250" stroke={GRAPHITE} strokeWidth="6" />
        <circle cx="440" cy="244" r="10" fill="#3d6fae" />
      </g>
    </svg>
  );
}

export function PersonalTransporterFigure({ selected = null, className }: { selected?: string | null; className?: string }) {
  return (
    <svg viewBox="0 0 440 460" className={className} aria-hidden="true" focusable="false">
      <defs>{GLOW_FILTER}</defs>
      <line x1="10" y1="432" x2="430" y2="432" stroke={TEAL} strokeOpacity="0.3" />
      <g style={hl(selected, "seat")}>
        <rect x="112" y="308" width="200" height="54" rx="16" fill={SHELL} />
        <rect x="186" y="272" width="36" height="38" fill={GRAPHITE} />
        <rect x="124" y="240" width="172" height="34" rx="14" fill="#3d6fae" />
        <rect x="106" y="80" width="34" height="180" rx="14" fill="#3d6fae" transform="rotate(-6 123 170)" />
        <rect x="136" y="198" width="136" height="14" rx="6" fill={GRAPHITE} />
        <path d="M306 350 L336 394 H396" fill="none" stroke={GRAPHITE} strokeWidth="10" />
      </g>
      <g style={hl(selected, "wheels")}>
        <circle cx="150" cy="380" r="52" fill={JOINT} />
        <circle cx="150" cy="380" r="22" fill={GRAPHITE} />
        <circle cx="292" cy="400" r="32" fill={JOINT} />
        <circle cx="292" cy="400" r="14" fill={GRAPHITE} />
      </g>
      <g style={hl(selected, "sensors")}>
        <rect x="306" y="318" width="10" height="26" rx="4" fill="#05080e" stroke={BLUE} strokeWidth="2" />
        <line x1="104" y1="90" x2="104" y2="46" stroke={GRAPHITE} strokeWidth="5" />
        <rect x="86" y="30" width="36" height="18" rx="6" fill={GRAPHITE} />
        <rect x="86" y="37" width="36" height="4" fill={BLUE} />
      </g>
      <g style={hl(selected, "screen")}>
        <line x1="266" y1="200" x2="272" y2="172" stroke={GRAPHITE} strokeWidth="5" />
        <rect x="256" y="126" width="16" height="52" rx="5" fill={GRAPHITE} transform="rotate(14 264 152)" />
        <rect x="254" y="132" width="5" height="40" rx="2" fill={TEAL} transform="rotate(14 264 152)" />
      </g>
      <g style={hl(selected, "stop")}>
        <rect x="206" y="190" width="30" height="8" rx="3" fill={SHELL} />
        <rect x="211" y="178" width="20" height="13" rx="5" fill={AMBER} />
      </g>
    </svg>
  );
}

export function ModelFigure({
  model,
  selected,
  className,
}: {
  model: ModelId;
  selected?: string | null;
  className?: string;
}) {
  const props = { selected: selected ?? null, ...(className ? { className } : {}) };
  switch (model) {
    case "humanoid":
      return <HumanoidFigure {...props} />;
    case "industrial-arm":
      return <ArmFigure {...props} />;
    case "quadruped":
      return <QuadrupedFigure {...props} />;
    case "mobile-manipulator":
      return <MobileManipulatorFigure {...props} />;
    case "delivery-robot":
      return <DeliveryRobotFigure {...props} />;
    case "drone":
      return <DroneFigure {...props} />;
    case "field-robot":
      return <FieldRobotFigure {...props} />;
    case "floor-cleaner":
      return <FloorCleanerFigure {...props} />;
    case "field-implement":
      return <FieldImplementFigure {...props} />;
    case "underwater-vehicle":
      return <UnderwaterVehicleFigure {...props} />;
    case "planetary-rover":
      return <PlanetaryRoverFigure {...props} />;
    case "free-flyer":
      return <FreeFlyerFigure {...props} />;
    case "capsule-robot":
      return <CapsuleRobotFigure {...props} />;
    case "personal-transporter":
      return <PersonalTransporterFigure {...props} />;
  }
}
