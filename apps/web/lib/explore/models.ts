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
  {
    id: "quadruped",
    name: "Four-legged",
    kind: "Illustrative four-legged robot",
    intro:
      "Four-legged robots walk where wheels struggle: stairs, gravel and plant floors. Explore what each part does, then how to judge the claims made about it.",
    description:
      "An illustrative four-legged robot standing on a round platform: a long white body with dark side panels and a teal light strip, four jointed legs with knees bent backwards, a dark sensor head with two round camera windows at the front, and mounting rails on its back carrying a blue sensor box with a round scanner. Beside it, a tablet controller on a stand. Five hotspots: body, legs, sensors, payload and operator.",
    hotspots: [
      {
        part: "body",
        title: "Body: power and computing",
        short: "Battery, computers and the frame everything attaches to",
        whatItDoes:
          "The body holds the battery, the computers that balance and steer the robot, and the frame the legs and payloads attach to.",
        typically: [
          "A swappable battery",
          "Computers for balance, mapping and navigation",
          "A sealed frame against dust and rain",
        ],
        evidence: {
          IV: "An independent test of runtime and ingress protection under stated conditions.",
          MD: "Battery runtime and protection ratings in the maker's datasheet.",
          RD: "Research papers using the robot as a platform, which say what it carried and for how long.",
          PR: "Reports from sites about how often batteries are swapped during a shift.",
          ND: "Often missing: runtime with a full payload in cold or wet weather.",
        },
        askThis: "Is the stated runtime with a payload on board, or with the robot carrying nothing?",
        learn: { href: "/ready/work/path/reading-a-claim", label: "Lesson: reading a robot claim" },
      },
      {
        part: "legs",
        title: "Legs: walking on rough ground",
        short: "Motors in each joint, balance and footing",
        whatItDoes:
          "Each leg has motors at the hip and knee. Balance software adjusts every step, which lets the robot climb stairs and walk on uneven ground.",
        typically: [
          "Three motors per leg",
          "Contact sensing in the feet or joints",
          "Balance control that recovers from slips",
        ],
        evidence: {
          IV: "An independent trial over stated terrain, with how often the robot fell or needed help.",
          MD: "The maker's figures for top speed, step height and slope.",
          RD: "Research on new walking controllers, often shown first in a lab or on a test course.",
          PR: "Videos and reports of the robot walking at real sites.",
          ND: "Often missing: how often a person had to step in during a long deployment.",
        },
        askThis: "Was the walking shown in one take on a prepared course, or across many days at a real site?",
        learn: { href: "/ready/demo-or-deployment", label: "Practise: demo or deployment?" },
      },
      {
        part: "sensors",
        title: "Sensors: seeing the way",
        short: "Cameras and depth sensors for walking and avoiding obstacles",
        whatItDoes:
          "Cameras and depth sensors around the body let the robot place its feet, avoid obstacles and follow a mapped route.",
        typically: [
          "Stereo or depth cameras on several sides",
          "Sometimes a laser scanner",
          "Lights for dark spaces",
        ],
        evidence: {
          IV: "An independent evaluation of obstacle detection in stated lighting and clutter.",
          MD: "The list of fitted sensors in the maker's documentation.",
          RD: "Papers on perception and mapping using the robot.",
          PR: "Coverage of the robot working in plants, tunnels or construction sites.",
          ND: "Often missing: what the cameras record, where it is stored and who can see it.",
        },
        askThis: "What do its cameras record while it works near people, and who can see the footage?",
        learn: { href: "/ready", label: "Readiness Academy" },
      },
      {
        part: "payload",
        title: "Payload: the job it carries",
        short: "Rails for inspection sensors, cameras or an arm",
        whatItDoes:
          "Rails on the back carry the equipment that does the actual job, such as thermal cameras, gas sensors, laser scanners or an arm.",
        typically: [
          "Mounting rails with power and data",
          "Inspection sensors or a pan-and-tilt camera",
          "Sometimes a small arm for doors and valves",
        ],
        evidence: {
          IV: "An independent check of inspection results against readings taken by people.",
          MD: "The maximum payload and the list of supported attachments.",
          RD: "Research on new attachments and tasks.",
          PR: "Reports of which inspections a site has handed to the robot.",
          ND: "Often missing: which readings still need a person to check them.",
        },
        askThis: "Which inspection results are acted on directly, and which are checked by a person first?",
        learn: { href: "/ready/work/path/your-work-as-tasks", label: "Lesson: your work as tasks" },
      },
      {
        part: "operator",
        title: "Operator: who is in control",
        short: "Remote control, planned missions and stopping the robot",
        whatItDoes:
          "A trained operator drives the robot with a tablet controller or plans missions it then walks on its own. The operator can pause or stop it.",
        typically: [
          "A hand-held tablet controller",
          "Planned routes it repeats on its own",
          "A stop function the operator can reach",
        ],
        evidence: {
          IV: "Safety certification of the stop functions by an independent body.",
          MD: "The maker's description of remote and autonomous modes.",
          RD: "Research on robots that plan their own missions.",
          PR: "Reports of how many robots one operator supervises at a site.",
          ND: "Often missing: how often the robot is driven by hand in practice.",
        },
        askThis: "Is it walking on its own here, or is someone driving it out of shot?",
        learn: { href: "/ready/demo-or-deployment", label: "Practise: demo or deployment?" },
      },
    ],
  },
  {
    id: "mobile-manipulator",
    name: "Mobile arm",
    kind: "Illustrative mobile robot with an arm",
    intro:
      "Mobile robots with an arm move boxes in warehouses, from trailers to conveyors. Explore what each part does, then how to judge the claims made about it.",
    description:
      "An illustrative warehouse robot on a dark wheeled base with an amber light strip, a white mast rising from a turntable, a camera head on top of the mast, and a jointed arm reaching towards a stack of cardboard boxes, ending in a blue plate with four suction cups. Five hotspots: base, mast, arm, gripper and perception.",
    hotspots: [
      {
        part: "base",
        title: "Base: moving around the site",
        short: "Wheels, battery and getting from task to task",
        whatItDoes:
          "The wheeled base carries the robot between trailers, shelves and conveyors and holds the battery that powers it.",
        typically: [
          "Wheels that can turn on the spot",
          "A large battery for a working shift",
          "Lights that show when it is on and moving",
        ],
        evidence: {
          IV: "An independent site trial that records time between faults over weeks.",
          MD: "The maker's figures for battery runtime and footprint.",
          RD: "Research on navigation in busy warehouses.",
          PR: "Reports of which sites run the robot and for how many shifts.",
          ND: "Often missing: how much the site was changed to make room for the robot.",
        },
        askThis: "What had to change in the warehouse before the robot could work there?",
        learn: { href: "/ready/cases/employer-pilots-warehouse-robots", label: "Case: your employer pilots robots" },
      },
      {
        part: "mast",
        title: "Mast: reach and stability",
        short: "The column that sets how high and how far it reaches",
        whatItDoes:
          "The mast and turntable lift and turn the arm, setting how high and how far it reaches, and keeping the robot stable while it lifts.",
        typically: [
          "A turntable that turns the arm",
          "Counterweight or a low battery to stay stable",
          "Limits on reach while lifting heavy boxes",
        ],
        evidence: {
          IV: "An independent test of stability with the heaviest stated box at full reach.",
          MD: "Reach and box-weight limits in the maker's documentation.",
          RD: "Research on whole-body planning for mobile manipulators.",
          PR: "Coverage of the kinds of trailers and stacks the robot handles.",
          ND: "Often missing: what happens with boxes that are crushed, wet or badly stacked.",
        },
        askThis: "Is the stated box weight for the full stack height, or only near the floor?",
        learn: { href: "/ready/work/path/reading-a-claim", label: "Lesson: reading a robot claim" },
      },
      {
        part: "arm",
        title: "Arm: moving the load",
        short: "Joints that move boxes from the stack to a conveyor",
        whatItDoes:
          "The arm moves each box from the stack to a conveyor or pallet, planning a path that avoids the walls and other boxes.",
        typically: [
          "Several powered joints",
          "Path planning around the stack",
          "Speed limits when people are near",
        ],
        evidence: {
          IV: "Boxes per hour measured independently over a full shift.",
          MD: "The maker's figures for boxes per hour, usually at best conditions.",
          RD: "Research on picking from mixed and messy stacks.",
          PR: "Reports from operators about real throughput.",
          ND: "Often missing: the rate across a whole shift, including stops and restarts.",
        },
        askThis: "Is the boxes-per-hour figure a peak, or an average over a real shift?",
        learn: { href: "/ready/work/path/reading-a-claim", label: "Lesson: reading a robot claim" },
      },
      {
        part: "gripper",
        title: "Gripper: holding boxes",
        short: "Suction cups that grip boxes of many sizes",
        whatItDoes:
          "Suction cups hold a box by its face. Software chooses which cups to switch on for the size of box in front of it.",
        typically: [
          "An array of suction cups",
          "Pressure sensing to check the grip",
          "A plate sized for common box faces",
        ],
        evidence: {
          IV: "Independent counts of dropped or damaged boxes.",
          MD: "The maker's list of box sizes and weights it handles.",
          RD: "Research on gripping soft, wrapped or damaged packaging.",
          PR: "Reports from sites about which loads are still unloaded by hand.",
          ND: "Often missing: which boxes it cannot pick, and who handles those.",
        },
        askThis: "Which boxes does the robot leave for people, and how heavy are they?",
        learn: { href: "/ready/work/path/your-work-as-tasks", label: "Lesson: your work as tasks" },
      },
      {
        part: "perception",
        title: "Perception: finding the next box",
        short: "Cameras that find box edges and see people nearby",
        whatItDoes:
          "Cameras on the mast find the edges of each box in the stack and watch the space around the robot so it can slow or stop when someone comes close.",
        typically: [
          "Depth cameras facing the stack",
          "Sensors that watch for people nearby",
          "Software that picks the next box",
        ],
        evidence: {
          IV: "An independent safety assessment of how the robot detects people.",
          MD: "The maker's description of its safety zones and sensors.",
          RD: "Research on recognising boxes in cluttered stacks.",
          PR: "Coverage of how workers and robots share the loading dock.",
          ND: "Often missing: the site's own risk assessment, which belongs to the employer.",
        },
        askThis: "How close can people work to it, and who decided that?",
        learn: { href: "/ready/cases/employer-pilots-warehouse-robots", label: "Case: your employer pilots robots" },
      },
    ],
  },
  {
    id: "delivery-robot",
    name: "Delivery robot",
    kind: "Illustrative delivery robot",
    intro:
      "Small delivery robots carry food and parcels along pavements. Explore what each part does, then how to judge the claims made about it.",
    description:
      "An illustrative small delivery robot on six dark wheels: a white box-shaped body with a lid on top, a dark front panel with three round camera windows, a blue light at the front and an amber light at the back, a tall thin pole with an amber flag, and a small round antenna on the lid. Five hotspots: wheels, cargo, sensors, visibility and connectivity.",
    hotspots: [
      {
        part: "wheels",
        title: "Wheels: pavements and kerbs",
        short: "Six wheels for kerbs, slopes and uneven paving",
        whatItDoes:
          "Six wheels on linked arms let the robot climb low kerbs and keep steady on uneven paving at walking pace.",
        typically: [
          "Six driven wheels",
          "Suspension arms that tilt over kerbs",
          "A speed limit close to walking pace",
        ],
        evidence: {
          IV: "Independent records of how the robots cope with kerbs, snow or crowds.",
          MD: "The maker's figures for speed, range and the kerbs it climbs.",
          RD: "Research on robots moving among pedestrians.",
          PR: "Local news about robots on particular streets and campuses.",
          ND: "Often missing: how often a robot gets stuck and needs someone to help it.",
        },
        askThis: "What happens when it meets a high kerb, a pushchair or a crowd?",
        learn: { href: "/ready/demo-or-deployment", label: "Practise: demo or deployment?" },
      },
      {
        part: "cargo",
        title: "Cargo: the locked compartment",
        short: "The compartment that only the recipient opens",
        whatItDoes:
          "The body is a locked compartment. The person who placed the order opens it, usually from an app, when the robot arrives.",
        typically: [
          "A lid that locks while the robot travels",
          "Unlocking from the recipient's phone",
          "Room for a few bags or parcels",
        ],
        evidence: {
          IV: "An independent review of the service, including delivery times and failures.",
          MD: "The maker's figures for capacity and weight limits.",
          RD: "Studies of how people use robot delivery.",
          PR: "Reports of the service in named cities and campuses.",
          ND: "Often missing: how many deliveries fail and why.",
        },
        askThis: "What happens to the delivery if the robot cannot reach you?",
        learn: { href: "/ready/work/path/reading-a-claim", label: "Lesson: reading a robot claim" },
      },
      {
        part: "sensors",
        title: "Sensors: seeing the street",
        short: "Cameras and sensors for finding the way and avoiding people",
        whatItDoes:
          "Cameras and other sensors let the robot follow its route, find crossings and avoid people, animals and obstacles.",
        typically: [
          "Cameras facing in several directions",
          "Sensors for nearby obstacles",
          "Maps of the pavements it uses",
        ],
        evidence: {
          IV: "An independent assessment of how the robot detects and avoids people.",
          MD: "The maker's description of its sensors and how it navigates.",
          RD: "Research on navigation among pedestrians.",
          PR: "Coverage of incidents and how the service responded.",
          ND: "Often missing: what the cameras record about passers-by, and how long it is kept.",
        },
        askThis: "What does it record about people who walk past it, and for how long?",
        learn: { href: "/ready", label: "Readiness Academy" },
      },
      {
        part: "visibility",
        title: "Visibility: being seen",
        short: "Flag and lights so people notice it",
        whatItDoes:
          "A tall flag and lights at the front and back make the low robot easier to notice for pedestrians, cyclists and drivers.",
        typically: [
          "A tall flag on a thin pole",
          "Front and rear lights",
          "Sometimes sounds or a screen",
        ],
        evidence: {
          IV: "Independent studies of how easily people notice and pass the robots.",
          MD: "The maker's description of lights and signals.",
          RD: "Research on how robots signal what they will do next.",
          PR: "Reports from people who use wheelchairs, canes or pushchairs on the same pavements.",
          ND: "Often missing: how the robots affect people with limited sight or mobility.",
        },
        askThis: "How does it make way for someone using a wheelchair or a cane?",
        learn: { href: "/ready/cases", label: "Case: decide with incomplete information" },
      },
      {
        part: "connectivity",
        title: "Connectivity: people behind the robot",
        short: "Mobile data link and remote help",
        whatItDoes:
          "A mobile data link connects the robot to the service. Remote staff can see where it is and help it when it is unsure.",
        typically: [
          "A mobile data connection",
          "Remote staff who help with hard crossings",
          "Location tracking for the recipient",
        ],
        evidence: {
          IV: "An independent account of how much driving is done by remote staff.",
          MD: "The service's description of remote assistance.",
          RD: "Research on remote supervision of many robots by few people.",
          PR: "Reports on the jobs created to supervise and maintain the robots.",
          ND: "Often missing: how many robots one person supervises, and how often they step in.",
        },
        askThis: "How much of the trip is the robot deciding, and how much is a remote person?",
        learn: { href: "/ready/demo-or-deployment", label: "Practise: demo or deployment?" },
      },
    ],
  },
];

export function explorerModel(id: string): ExplorerModel | null {
  return EXPLORER_MODELS.find((m) => m.id === id) ?? null;
}
