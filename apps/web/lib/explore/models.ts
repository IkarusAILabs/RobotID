import type { ModelId } from "@platform/viewer3d";

/**
 * Explorer content for the ORIGINAL illustrative models in packages/viewer3d (CC-BY-4.0, like
 * the readiness text). These are general explanations of how a kind of part works. They make
 * no claim about any real robot, so they carry no evidence class themselves. Instead each
 * hotspot teaches what each evidence class looks like for that part, so readers can judge the
 * claims they meet on real profiles (design_system.md §5.13.2: real-robot hotspots need a claim).
 */

export type EvidenceKey = "IV" | "MD" | "RD" | "PR" | "ND";

export const EVIDENCE_KEYS: readonly EvidenceKey[] = ["IV", "MD", "RD", "PR", "ND"];

export const EVIDENCE_KEY_NAME: Record<EvidenceKey, string> = {
  IV: "Independently verified",
  MD: "Manufacturer documented",
  RD: "Research demonstrated",
  PR: "Publicly reported",
  ND: "Not publicly documented",
};

export interface ExplorerHotspot {
  part: string;
  title: string;
  /** One line, used in the marker's accessible name and the hotspot list. */
  short: string;
  whatItDoes: string;
  typically: readonly string[];
  /** What each kind of evidence looks like for this part. */
  evidence: Record<EvidenceKey, string>;
  /** A question to ask of any claim about this part. */
  askThis: string;
  learn: { href: string; label: string };
}

export interface ExplorerModel {
  id: ModelId;
  name: string;
  kind: string;
  intro: string;
  /** Text alternative for the canvas (aria-describedby). */
  description: string;
  hotspots: readonly ExplorerHotspot[];
}

export const FIDELITY_LABEL = "Illustrative model: not a real product";
export const FIDELITY_NOTE =
  "An original model drawn for this site to explain how this kind of robot is put together. It does not show any manufacturer's design, and nothing here is a claim about a specific robot.";

export const EXPLORER_MODELS: readonly ExplorerModel[] = [
  {
    id: "humanoid",
    name: "Humanoid",
    kind: "Illustrative humanoid robot",
    intro:
      "Six systems make a humanoid work. Explore each one, then learn how to judge what makers say about it.",
    description:
      "An illustrative humanoid robot standing upright on a round platform: a rounded white head with a dark visor and a thin light strip, a white torso with an amber ring on the chest, a dark module on the back, jointed arms with simple hands, and jointed legs with flat feet. Six hotspots: head, arms, legs, processing, communication and human interface.",
    hotspots: [
      {
        part: "head",
        title: "Head: sensing and perception",
        short: "Sensors, cameras and environmental awareness",
        whatItDoes:
          "Cameras, depth sensors and microphones gather information about the surroundings. Perception software turns that into a working picture: where obstacles, objects and people are.",
        typically: [
          "Colour and depth cameras",
          "Lidar or other range sensors, sometimes elsewhere on the body",
          "Microphones",
          "An inertial unit that senses tilt and motion",
        ],
        evidence: {
          IV: "A test by someone other than the maker, for example a published evaluation of how reliably the robot detects people in different lighting.",
          MD: "The maker's datasheet listing which sensors are fitted. It tells you what is installed, not how well perception works in your setting.",
          RD: "A paper showing a perception method on this robot, usually in controlled lab conditions.",
          PR: "A journalist's description of what the robot seemed to notice during a visit or demo.",
          ND: "Often missing: how perception fails in clutter, glare or crowds, and whether video is stored or sent anywhere.",
        },
        askThis: "Was this shown in a real workplace, or in a prepared demo space?",
        learn: { href: "/ready/demo-or-deployment", label: "Practise: demo or deployment?" },
      },
      {
        part: "arms",
        title: "Arms and hands: manipulation",
        short: "Gripping, object handling and interaction",
        whatItDoes:
          "Motors in the shoulders, elbows and wrists position the hands; the hands or grippers hold objects. Handling soft, slippery or unfamiliar objects is still one of the hardest problems in robotics.",
        typically: [
          "Several motorised joints per arm",
          "Simple grippers or multi-fingered hands",
          "Force or touch sensing in some designs",
        ],
        evidence: {
          IV: "Third-party trials reporting how often the robot completes a handling task without help.",
          MD: "Specified payload, reach and number of joints. Payload is often quoted for ideal conditions.",
          RD: "Research videos of dexterous tasks, sometimes sped up or remotely operated: check the caption.",
          PR: "Reports from pilot sites about which items the robot handles and which it leaves to people.",
          ND: "Often missing: success rates, how many attempts a clip took, and whether a person was operating it.",
        },
        askThis: "Was the robot acting on its own, or was a person controlling it remotely?",
        learn: {
          href: "/ready/work/path/demo-or-deployment",
          label: "Lesson: demo, pilot or deployment?",
        },
      },
      {
        part: "legs",
        title: "Legs: mobility and balance",
        short: "Walking, balance and navigation",
        whatItDoes:
          "Leg joints and balance control keep the robot upright while it walks, turns and recovers from pushes. Navigation software plans a route through the space.",
        typically: [
          "Motorised hip, knee and ankle joints",
          "Balance control using the inertial unit",
          "Maps and route planning",
        ],
        evidence: {
          IV: "Independent measurements of walking speed, battery life or stair climbing in stated conditions.",
          MD: "Top speed, weight and battery figures from the maker, usually measured on flat floors.",
          RD: "Published locomotion research, often on test tracks or in simulation first.",
          PR: "Coverage of the robot walking in public, at trade shows or on site visits.",
          ND: "Often missing: how often it falls, how long it runs between charges in real work, and how it behaves near people.",
        },
        askThis: "Under what conditions was this speed or battery figure measured?",
        learn: { href: "/ready/work/path/reading-a-claim", label: "Lesson: reading a robot claim" },
      },
      {
        part: "processing",
        title: "Processing: computing and autonomy",
        short: "Computing, AI capabilities and autonomy",
        whatItDoes:
          "Onboard computers run perception, planning and control. How much the robot decides for itself, and how much a person supervises, is a design choice that can change from task to task.",
        typically: [
          "Onboard computers, sometimes with AI accelerators",
          "Batteries, often in the torso",
          "Software that can be updated remotely",
        ],
        evidence: {
          IV: "An independent assessment of how much of a task runs without human help.",
          MD: "Descriptions of the computing hardware and the maker's own account of autonomy.",
          RD: "Research results for a learning or planning method, with the conditions stated.",
          PR: "Reports quoting the maker or customers about how autonomous the robot is in use.",
          ND: "Often missing: how often a person has to step in, and what the robot does when it is unsure.",
        },
        askThis: "How often does a person have to step in, and who is that person?",
        learn: { href: "/ready/cases", label: "Case: decide with incomplete information" },
      },
      {
        part: "communication",
        title: "Communication: connectivity and remote operation",
        short: "Connectivity and remote operation",
        whatItDoes:
          "Wireless links let the robot receive updates, report status and, in many systems, be supervised or driven remotely. Connectivity also determines where data goes.",
        typically: [
          "Wi-Fi or mobile data",
          "A link to the maker's or operator's cloud services",
          "Remote supervision or teleoperation tools",
        ],
        evidence: {
          IV: "Independent security testing or certification of the robot's connections.",
          MD: "The maker's privacy and security documentation: what is sent, where, and for how long.",
          RD: "Research on teleoperation or fleet management using this robot.",
          PR: "Reports on remote operators, outages or security issues.",
          ND: "Often missing: whether remote staff can see through the cameras, and where recordings are kept.",
        },
        askThis: "Can someone else see or control this robot remotely, and who?",
        learn: { href: "/ready/members", label: "Early access: home and personal safety" },
      },
      {
        part: "interface",
        title: "Human interface: interaction, oversight and control",
        short: "Human interaction, oversight and control",
        whatItDoes:
          "Lights, screens, speech and controls tell people what the robot is doing and let them direct or stop it. Clear signals and a reachable stop are central to safe work near people.",
        typically: [
          "Status lights or a display",
          "Speech or app control",
          "Emergency stop and safe-speed modes",
        ],
        evidence: {
          IV: "Certification against a recognised safety standard, issued by an independent body.",
          MD: "The maker's description of stop functions, safety modes and how the robot signals intent.",
          RD: "Studies of how people understand and trust the robot's signals.",
          PR: "Accounts from workers or the public about interacting with it.",
          ND: "Often missing: who is accountable if something goes wrong, and how incidents are reported.",
        },
        askThis: "How do people nearby know what it will do next, and how do they stop it?",
        learn: {
          href: "/ready/cases/employer-pilots-warehouse-robots",
          label: "Case: your employer pilots robots",
        },
      },
    ],
  },
  {
    id: "industrial-arm",
    name: "Industrial arm",
    kind: "Illustrative six-axis industrial robot arm",
    intro:
      "Industrial arms are the most deployed robots on earth. Explore the parts that make them useful and safe.",
    description:
      "An illustrative industrial robot arm on a round base: a white turret, two long white links joined by dark joints, a compact wrist and a two-finger gripper. A dark controller cabinet with a hand-held pendant stands to one side, and an amber line on the floor marks the working zone, with two light-curtain posts at its opening. Six hotspots: base, joints, wrist, gripper, controller and safety.",
    hotspots: [
      {
        part: "base",
        title: "Base: mounting and reach",
        short: "Mounting, footprint and reach",
        whatItDoes:
          "The base fixes the arm to the floor, a rail or a mobile platform, and sets the space the arm can reach.",
        typically: [
          "Bolted floor or pedestal mount",
          "Sometimes on a rail or a mobile robot",
          "A first joint that turns the whole arm",
        ],
        evidence: {
          IV: "Inspection records or third-party installation audits.",
          MD: "Reach and mounting options in the maker's datasheet.",
          RD: "Research on mobile manipulation, where arms ride on moving bases.",
          PR: "Coverage of installations at named sites.",
          ND: "Often missing: how the cell is laid out around people in a specific workplace.",
        },
        askThis: "Where does the arm's reach end, and where do people walk?",
        learn: { href: "/ready/work", label: "See kinds of work robots have reached" },
      },
      {
        part: "joints",
        title: "Joints: motion",
        short: "Motors, gears and the arm's degrees of freedom",
        whatItDoes:
          "Each joint has a motor and gearbox. Six joints let the tool reach a point from many angles, which is why six-axis arms are so versatile.",
        typically: [
          "Electric servo motors with precise gearboxes",
          "Position sensors in every joint",
          "Brakes that hold position when power is cut",
        ],
        evidence: {
          IV: "Measured repeatability and speed from an independent test.",
          MD: "Payload, speed and repeatability figures from the maker.",
          RD: "Research on new control methods using the arm.",
          PR: "Reports of where the arm is used and for what.",
          ND: "Often missing: performance after years of wear in a particular plant.",
        },
        askThis: "Is the stated payload for the full reach, or only close to the base?",
        learn: { href: "/ready/work/path/reading-a-claim", label: "Lesson: reading a robot claim" },
      },
      {
        part: "wrist",
        title: "Wrist: orientation",
        short: "Orienting the tool precisely",
        whatItDoes:
          "The last joints turn and tilt the tool so it meets the work at the right angle, for welding, painting or picking.",
        typically: [
          "Three compact joints",
          "A standard flange for changing tools",
          "Sometimes a force sensor",
        ],
        evidence: {
          IV: "Independent measurement of path accuracy.",
          MD: "Wrist load limits and flange standards in the documentation.",
          RD: "Research on force-controlled tasks such as polishing or assembly.",
          PR: "Coverage of specific applications.",
          ND: "Often missing: how the task was programmed and how long setup took.",
        },
        askThis: "How long does it take to set the robot up for a new task?",
        learn: { href: "/ready/work/path/your-work-as-tasks", label: "Lesson: your work as tasks" },
      },
      {
        part: "gripper",
        title: "Gripper: the tool",
        short: "Grippers, suction cups, welders and other tools",
        whatItDoes:
          "The tool at the end does the actual work: grips, sucks, welds, sprays or screws. Changing the tool changes what the robot can do.",
        typically: [
          "Two-finger or vacuum grippers",
          "Welding torches, spray guns, screwdrivers",
          "Cameras for finding parts",
        ],
        evidence: {
          IV: "Independent pick-success rates on stated items.",
          MD: "The tool maker's specification of grip force and suitable items.",
          RD: "Research on picking unfamiliar or deformable objects.",
          PR: "Reports from sites about what the robot picks reliably.",
          ND: "Often missing: which items are still handled by people, and why.",
        },
        askThis: "Which items does this robot still leave to people?",
        learn: {
          href: "/ready/cases/employer-pilots-warehouse-robots",
          label: "Case: your employer pilots robots",
        },
      },
      {
        part: "controller",
        title: "Controller: programming and oversight",
        short: "The robot's computer, teach pendant and stop button",
        whatItDoes:
          "The controller cabinet runs the robot's program. A hand-held teach pendant lets a trained person program, jog and stop the arm.",
        typically: [
          "Controller cabinet with safety functions",
          "Teach pendant with an emergency stop",
          "Connections to the factory's systems",
        ],
        evidence: {
          IV: "Safety-function certification by an independent body.",
          MD: "Programming and safety manuals from the maker.",
          RD: "Research on easier programming, such as demonstration or speech.",
          PR: "Coverage of training programmes and skills needs.",
          ND: "Often missing: who on site is trained and authorised to change programs.",
        },
        askThis: "Who is trained to program and stop it, and could that be you?",
        learn: {
          href: "/ready/work/path/training-and-support",
          label: "Lesson: training and support",
        },
      },
      {
        part: "safety",
        title: "Safety: guarding and zones",
        short: "Guarding, light curtains and marked zones",
        whatItDoes:
          "Fences, light curtains, floor markings and speed limits keep people out of harm's way, or slow and stop the arm when someone comes close.",
        typically: [
          "Fences or light curtains at openings",
          "Marked floor zones",
          "Speed and force limits for collaborative work",
        ],
        evidence: {
          IV: "A risk assessment and conformity checks for the installed cell.",
          MD: "The maker's description of collaborative and safety modes.",
          RD: "Studies of how people and robots share space.",
          PR: "Reports of incidents and regulator findings.",
          ND: "Often missing: the site's own risk assessment, which belongs to the employer.",
        },
        askThis: "Has a risk assessment been done for this installation, and can workers see it?",
        learn: {
          href: "/ready/cases/employer-pilots-warehouse-robots",
          label: "Case: your employer pilots robots",
        },
      },
    ],
  },
];

export function explorerModel(id: string): ExplorerModel | null {
  return EXPLORER_MODELS.find((m) => m.id === id) ?? null;
}
