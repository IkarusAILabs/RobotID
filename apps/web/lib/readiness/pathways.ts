import { HOME_SAFETY_PATH } from "./home-question";

/**
 * The three readiness pathways (immersive_redesign.md §3), one per readiness area (#DL169).
 * Missions link only to activities that exist. Paths B and C stay in early access until their
 * policy review is finished (readiness content policy §9).
 */
export type MissionKind =
  "Challenge" | "Checklist" | "Learning path" | "Decision scenario" | "Exploration" | "Early access";

export interface Mission {
  title: string;
  href: string;
  kind: MissionKind;
  /** What the reader practises, stated as an outcome. */
  outcome: string;
}

export interface Pathway {
  letter: "A" | "B" | "C";
  /** Matches the readiness area ids used on /ready. */
  area: "work" | "home" | "security";
  title: string;
  areaName: string;
  question: string;
  promise: string;
  topics: readonly string[];
  status: "open" | "early-access";
  href: string;
  missions: readonly Mission[];
}

export const PATHWAYS: readonly Pathway[] = [
  {
    letter: "A",
    area: "work",
    title: "Workforce readiness",
    areaName: "Work and career",
    question: "Is my work about to change?",
    promise:
      "Understand how robots and physical AI change the workplace, and plan your next step with evidence, not hype.",
    topics: [
      "Automation and employment",
      "Human-robot collaboration",
      "Emerging professions",
      "Skills for the future",
      "Workplace transformation",
    ],
    status: "open",
    href: "/ready/work",
    missions: [
      {
        title: "Demo or deployment?",
        href: "/ready/demo-or-deployment",
        kind: "Challenge",
        outcome: "Tell a demonstration from a pilot from real, everyday use.",
      },
      {
        title: "The five-lesson learning path",
        href: "/ready/work/path",
        kind: "Learning path",
        outcome: "Read a robot claim, break your work into tasks and plan a move.",
      },
      {
        title: "Assessed checks",
        href: "/ready/checks",
        kind: "Challenge",
        outcome: "Show what you can do on questions you have not seen, and confirm it a week later.",
      },
      {
        title: "Your employer pilots warehouse robots",
        href: "/ready/cases/employer-pilots-warehouse-robots",
        kind: "Decision scenario",
        outcome: "Decide what to ask and do when robots arrive at work.",
      },
      {
        title: "Explore an industrial arm",
        href: "/explore?model=industrial-arm",
        kind: "Exploration",
        outcome: "Learn the parts of the most deployed robot in the world and how it is kept safe.",
      },
    ],
  },
  {
    letter: "B",
    area: "home",
    title: "Personal safety readiness",
    areaName: "Home and personal safety",
    question: "Could a robot, drone or device be used against me?",
    promise:
      "Understand what home robots, drones and connected devices can see and share, and how to protect yourself.",
    topics: [
      "Privacy and surveillance",
      "Safe human-robot interaction",
      "Connected-device security",
      "Misuse and harassment",
      "Protective actions and reporting",
    ],
    status: "early-access",
    href: "/ready/members",
    missions: [
      {
        title: "Is this robot safe for my home?",
        href: HOME_SAFETY_PATH,
        kind: "Checklist",
        outcome: "Ask for the right evidence, and know what a safety mark does and does not tell you.",
      },
      {
        title: "Explore a humanoid's sensors and connections",
        href: "/explore?model=humanoid",
        kind: "Exploration",
        outcome: "See what a robot can sense and where its data can go.",
      },
      {
        title: "Early access lessons and cases",
        href: "/ready/members",
        kind: "Early access",
        outcome: "Secure your devices and know how to document and report misuse.",
      },
    ],
  },
  {
    letter: "C",
    area: "security",
    title: "Societal and security readiness",
    areaName: "Conflict and security",
    question: "What do robots mean for war and for my safety?",
    promise:
      "Understand robotics in public spaces, who is accountable, and how footage is used to mislead.",
    topics: [
      "Robotics in public spaces",
      "Autonomous systems and governance",
      "Critical infrastructure",
      "Military and security applications",
      "Human accountability",
      "Misinformation",
    ],
    status: "early-access",
    href: "/ready/members",
    missions: [
      {
        title: "A viral robot video",
        href: "/ready/cases/viral-robot-video",
        kind: "Decision scenario",
        outcome: "Check a striking robot clip before you believe or share it.",
      },
      {
        title: "Early access lessons and cases",
        href: "/ready/members",
        kind: "Early access",
        outcome: "Know the law, the treaties and where official guidance is.",
      },
    ],
  },
];

/** Every mission once, in pathway order (for the home page and My Journey). */
export function allMissions(): (Mission & { letter: Pathway["letter"] })[] {
  const seen = new Set<string>();
  const out: (Mission & { letter: Pathway["letter"] })[] = [];
  for (const p of PATHWAYS) {
    for (const m of p.missions) {
      if (seen.has(m.href)) continue;
      seen.add(m.href);
      out.push({ ...m, letter: p.letter });
    }
  }
  return out;
}
