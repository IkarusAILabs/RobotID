import type { Maturity } from "@platform/ui";
import { DISPUTED_LABEL } from "./format";

/**
 * Rules the methods page explains (TRU-02). The database applies them; method-rules.test.ts checks
 * that the maturity rules here still match content.deployment_statuses.
 */
export const MATURITY_RULES: readonly { status: string; maturity: Maturity | null }[] = [
  { status: "Announced", maturity: "speculative" },
  { status: "Concept", maturity: "speculative" },
  { status: "Research", maturity: "emerging" },
  { status: "Research concluded", maturity: "emerging" },
  { status: "Prototype", maturity: "emerging" },
  { status: "Testing", maturity: "emerging" },
  { status: "Pilot", maturity: "emerging" },
  { status: "Commercially available", maturity: "existing" },
  { status: "Operational", maturity: "existing" },
  { status: "Discontinued", maturity: "existing" },
  { status: "Status unclear", maturity: null },
];

/** "Research, Prototype, Pilot" for one label; null lists the statuses that set none. */
export function statusesFor(maturity: Maturity | null): string {
  return MATURITY_RULES.filter((r) => r.maturity === maturity)
    .map((r) => r.status)
    .join(", ");
}

export const CONFIDENCE_BANDS = [
  { name: "High", about: "The source states it clearly and we have no reason to doubt it." },
  { name: "Medium", about: "The source supports it, but something is missing, such as an independent source or the test conditions." },
  { name: "Low", about: "The support is weak. We publish it only with the word “Unverified”, or not at all." },
] as const;

export const CLAIM_LABELS = [
  { name: "Unverified", about: "We could not confirm the claim. Do not rely on it." },
  {
    name: DISPUTED_LABEL,
    about:
      "Someone says this and someone else contests it. We have not established whether it is true. We show what the other side says, and someone outside our team reviews the profile before it is published.",
  },
  { name: "Editorial inference", about: "Our editors concluded it from the sources; no source says it outright." },
  { name: "Demonstrated", about: "A source shows the robot doing it." },
  { name: "Claimed", about: "A source, often the maker, says the robot can do it." },
  { name: "Target", about: "The maker has set it as a goal and has not shown it yet." },
] as const;

/** Words that appear on profiles. Plain meanings, in alphabetical order. */
export const GLOSSARY = [
  { term: "API", meaning: "A way for other software to give the robot instructions or read its data." },
  { term: "Degrees of freedom", meaning: "The number of separate ways a robot’s joints can move. More of them usually means more flexible movement." },
  { term: "Firmware", meaning: "Software stored in the robot that runs its hardware. An over-the-air update replaces it through a network connection." },
  { term: "Humanoid", meaning: "A robot with a body shaped roughly like a person’s." },
  { term: "Lidar", meaning: "A sensor that measures distance with laser light, often used to map surroundings." },
  { term: "Payload", meaning: "The weight a robot can carry or lift. It often depends on posture, speed or reach." },
  { term: "Quadruped", meaning: "A robot that walks on four legs." },
  { term: "Repeatability", meaning: "How closely a robot returns to the same position each time. It is not the same as accuracy." },
  { term: "ROS", meaning: "Robot Operating System: widely used open-source software for building robot programs. ROS 2 is its newer version." },
  { term: "SDK", meaning: "Software development kit: tools and code for writing programs for the robot." },
  { term: "SLAM", meaning: "Simultaneous localisation and mapping: building a map while working out where the robot is on it." },
  { term: "Teleoperation", meaning: "A person controlling the robot from elsewhere." },
] as const;
