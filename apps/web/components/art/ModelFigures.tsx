import type { ModelId } from "@platform/viewer3d";

/**
 * Flat drawings of the two illustrative models, matching packages/viewer3d. Used for the 2D
 * view of the explorer (design_system.md §5.13.5) and as the hero's poster and fallback.
 * Callout points are in each drawing's viewBox units and mirror the 3D anchors.
 */
export const FIGURE_VIEWBOX: Record<ModelId, { w: number; h: number }> = {
  humanoid: { w: 400, h: 600 },
  "industrial-arm": { w: 520, h: 400 },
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
  return model === "humanoid" ? <HumanoidFigure {...props} /> : <ArmFigure {...props} />;
}
