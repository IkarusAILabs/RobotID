import type { ProfileSnapshot } from "../profile/snapshot";
import { HOME_SAFETY_PATH, HOME_SAFETY_QUESTION } from "../readiness/home-question";
import { isWorkTaskGroup, type WorkTaskGroup } from "../readiness/work";

/**
 * Robotics Universe category guide (immersive_redesign.md §1.5, §5 phase 2). The descriptions
 * are general editorial explanations of a kind of robot. They make no claim about any product;
 * everything about a specific robot comes from its reviewed profile.
 *
 * Placement: a published profile appears in a category when its editors placed it there in the
 * Studio (content.entities.category_codes, reviewed with the profile), when its body form is
 * humanoid, or when one of its reviewed claims carries a kind-of-work tag
 * (qualifiers_json.task_group, #DL170) mapped to that category.
 */
export const CATEGORY_CODES = [
  "humanoid",
  "industrial",
  "healthcare",
  "domestic",
  "mobility",
  "agricultural",
  "drones",
  "space",
  "ocean",
  "microrobots",
  "research",
  "security",
] as const;
export type CategoryCode = (typeof CATEGORY_CODES)[number];

export interface RobotCategory {
  code: CategoryCode;
  name: string;
  /** One line for the card. */
  tagline: string;
  /** What these robots are, in plain words. */
  about: string;
  /** Where people meet them. */
  whereYouMeetThem: string;
  /** The readiness question worth asking. */
  readinessAngle: string;
  /** Kind-of-work tags that place a profile here; empty for form-factor categories. */
  taskGroups: readonly WorkTaskGroup[];
  /** Where the readiness angle continues. */
  readinessHref: string;
  /** Real systems in this category are never shown as interactive models (ADR-012). */
  policy2dOnly: boolean;
}

export const CATEGORIES: readonly RobotCategory[] = [
  {
    code: "humanoid",
    name: "Humanoid robots",
    tagline: "Built in our shape, to work in spaces made for people.",
    about:
      "Robots with a head, torso, two arms and usually two legs. The human shape lets them use stairs, doors and tools designed for people, but it is also one of the hardest forms to make reliable.",
    whereYouMeetThem:
      "Mostly in demonstrations, research labs and early factory or warehouse pilots. Many headline videos are demos, not deployments.",
    readinessAngle: "Is this humanoid working in real jobs, being piloted, or only demonstrated?",
    taskGroups: [],
    readinessHref: "/ready/demo-or-deployment",
    policy2dOnly: false,
  },
  {
    code: "industrial",
    name: "Industrial and logistics robots",
    tagline: "The most widely deployed robots in the world.",
    about:
      "Robot arms, autonomous mobile robots and inspection machines in factories, warehouses, construction sites and plants. Many have worked alongside people for years, often behind guarding or inside marked zones.",
    whereYouMeetThem:
      "Manufacturing lines, warehouses and distribution centres, inspection of sites and infrastructure, construction.",
    readinessAngle:
      "Which tasks in my work could these robots take on, and which still need people?",
    taskGroups: [
      "manufacturing",
      "warehousing_logistics",
      "inspection_maintenance",
      "construction",
    ],
    readinessHref: "/ready/work",
    policy2dOnly: false,
  },
  {
    code: "healthcare",
    name: "Healthcare and care robots",
    tagline: "Assisting clinicians, carers and patients.",
    about:
      "Surgical systems controlled by surgeons, hospital delivery robots, rehabilitation devices and social or monitoring robots used in care. Most keep a qualified person in charge.",
    whereYouMeetThem:
      "Operating theatres, hospital corridors, rehabilitation clinics and some care settings.",
    readinessAngle: "Who is in control, and what happens to the data these robots collect?",
    taskGroups: ["healthcare_care"],
    readinessHref: "/ready/work",
    policy2dOnly: false,
  },
  {
    code: "domestic",
    name: "Domestic and service robots",
    tagline: "In homes, shops, hotels and public buildings.",
    about:
      "Robot vacuums and mowers, cleaning machines for large buildings, and service robots in retail and hospitality. Many carry cameras, microphones and maps of the spaces they work in.",
    whereYouMeetThem: "Homes, gardens, supermarkets, hotels, airports and offices.",
    readinessAngle: `${HOME_SAFETY_QUESTION} And what can it see, hear and store?`,
    taskGroups: ["home_domestic", "cleaning_facilities", "retail_hospitality"],
    readinessHref: HOME_SAFETY_PATH,
    policy2dOnly: false,
  },
  {
    code: "mobility",
    name: "Vehicles, personal transporters and delivery robots",
    tagline: "Moving people and parcels with less or no human driving.",
    about:
      "Robotaxis, automated trucks and shuttles, self-driving chairs that carry one person, and small delivery robots on pavements. How much they drive themselves, and where, varies widely between services and cities.",
    whereYouMeetThem:
      "Some city streets and campuses, airports and hospitals, motorways in trials, and pavements in delivery zones.",
    readinessAngle:
      "Where is this service actually operating without a safety driver, and under what rules?",
    taskGroups: ["delivery_driving"],
    readinessHref: "/ready/work",
    policy2dOnly: false,
  },
  {
    code: "agricultural",
    name: "Agricultural robots",
    tagline: "Planting, tending, picking and milking.",
    about:
      "Milking systems, autonomous tractors, weeding and harvesting robots, and machines that monitor crops. Some are long established; others are still in field trials.",
    whereYouMeetThem: "Dairy farms, greenhouses, orchards and large arable fields.",
    readinessAngle: "Which farm tasks are robots reliably doing today, and which are still trials?",
    taskGroups: ["agriculture_food"],
    readinessHref: "/ready/work",
    policy2dOnly: false,
  },
  {
    code: "drones",
    name: "Drones",
    tagline: "Uncrewed aircraft, from toys to infrastructure tools.",
    about:
      "Small multirotors and fixed-wing aircraft used for filming, mapping, inspection, agriculture and deliveries. Most are flown or supervised by a remote pilot under aviation rules.",
    whereYouMeetThem:
      "Overhead at events and building sites, in inspections of power lines and roofs, and in hobby flying.",
    readinessAngle:
      "What are the rules where I live, and what can I do if a drone invades my privacy?",
    taskGroups: [],
    readinessHref: "/ready",
    policy2dOnly: false,
  },
  {
    code: "space",
    name: "Space robots",
    tagline: "Working where people can't easily go, or stay.",
    about:
      "Rovers on other planets, robot arms and free-flying helpers on space stations, and aircraft built for thin air. Signals take minutes to reach Mars, so these robots follow plans from Earth and handle some steps by themselves.",
    whereYouMeetThem:
      "On Mars and on the International Space Station, and here on Earth in mission pages, museums and open data anyone can explore.",
    readinessAngle: "Which decisions does the robot make by itself, and which does the team on Earth make?",
    taskGroups: [],
    readinessHref: "/ready/demo-or-deployment",
    policy2dOnly: false,
  },
  {
    code: "ocean",
    name: "Ocean and underwater robots",
    tagline: "Mapping, filming and inspecting below the surface.",
    about:
      "Vehicles a pilot steers through a cable, and vehicles that follow a planned route without one. Radio hardly works under water, so contact with a robot that has no cable is slow and limited.",
    whereYouMeetThem:
      "Research ships, harbours, fish farms, offshore energy sites, and films of the deep sea.",
    readinessAngle: "Is a person steering it through a cable, or is it working by itself out of contact?",
    taskGroups: [],
    readinessHref: "/ready/work",
    policy2dOnly: false,
  },
  {
    code: "microrobots",
    name: "In-body and micro robots",
    tagline: "Tiny machines and instruments for work inside the body.",
    about:
      "Capsules meant to be swallowed, particles steered with magnets, and surgical robots that move very small instruments for a surgeon. Many are still research: being shown in a laboratory or in animals is not the same as being approved for patients.",
    whereYouMeetThem:
      "Mostly in research news. A few surgical systems are used in hospitals, by trained surgeons.",
    readinessAngle: "Is this approved for patients where I live, in a trial, or still laboratory research?",
    taskGroups: [],
    readinessHref: "/ready/demo-or-deployment",
    policy2dOnly: false,
  },
  {
    code: "research",
    name: "Research and education robots",
    tagline: "Where new capabilities are first shown.",
    about:
      "Robots built or bought to study locomotion, manipulation, perception and learning, and robots used to teach. A capability shown here is a research result, not a product feature.",
    whereYouMeetThem: "Universities, research institutes, schools and science centres.",
    readinessAngle: "Is this a research demonstration, and how far is it from everyday use?",
    taskGroups: ["research_education"],
    readinessHref: "/ready/demo-or-deployment",
    policy2dOnly: false,
  },
  {
    code: "security",
    name: "Security and military systems",
    tagline: "Described by who authorises them and how they are governed.",
    about:
      "Patrol robots used by private security, and robotic systems used by armed forces. We describe what they verifiably do, who authorises their use and which laws apply, in text and 2D only.",
    whereYouMeetThem:
      "Some campuses, car parks and sites with private security; military systems mostly in news coverage of conflicts.",
    readinessAngle:
      "Who is accountable for this system, and how do I tell real footage from misleading clips?",
    taskGroups: ["security_patrol"],
    readinessHref: "/ready",
    policy2dOnly: true,
  },
];

const BY_CODE = new Map<string, RobotCategory>(CATEGORIES.map((c) => [c.code, c]));

export function isCategoryCode(value: unknown): value is CategoryCode {
  return typeof value === "string" && BY_CODE.has(value);
}

export function categoryByCode(code: CategoryCode): RobotCategory {
  return BY_CODE.get(code) as RobotCategory;
}

/**
 * Categories a profile belongs to, in guide order: the ones its editors chose, humanoids by
 * their body form, and the ones its reviewed kind-of-work tags map to.
 */
export function categoriesForProfile(profile: ProfileSnapshot): RobotCategory[] {
  const chosen = new Set<string>(profile.categories);
  if (profile.bodyForm === "humanoid") chosen.add("humanoid");
  const tags = new Set<string>(
    profile.claims
      .map((c) => c.taskGroup)
      .filter((t): t is string => t !== null && isWorkTaskGroup(t)),
  );
  return CATEGORIES.filter((c) => chosen.has(c.code) || c.taskGroups.some((t) => tags.has(t)));
}

/** No 3D view of any kind: by its category, or because editors flagged the robot itself (STU-11). */
export function isTwoDOnly(profile: ProfileSnapshot): boolean {
  return profile.twoDOnly || categoriesForProfile(profile).some((c) => c.policy2dOnly);
}

export function profilesInCategory(
  profiles: readonly ProfileSnapshot[],
  code: CategoryCode,
): ProfileSnapshot[] {
  return profiles.filter((p) => categoriesForProfile(p).some((c) => c.code === code));
}
