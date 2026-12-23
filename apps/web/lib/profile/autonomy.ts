/**
 * Words for autonomy assessments (EVD-05, POL-11). No zod here: client views import this file.
 * The definitions are a draft rubric; the methods page and the Studio form both use them.
 */
export const AUTONOMY_MODES = [
  { code: "not_established", name: "Not established", about: "The sources do not say clearly enough who or what is in control." },
  { code: "remote_controlled", name: "Remote controlled", about: "A person steers the robot directly, usually from nearby." },
  { code: "teleoperated", name: "Teleoperated", about: "A person does the task through the robot from elsewhere, using its cameras or other sensors." },
  { code: "assisted_autonomy", name: "Assisted autonomy", about: "A person operates the robot and software helps, for example with balance or avoiding obstacles." },
  { code: "task_level_autonomy", name: "Task-level autonomy", about: "The robot carries out set tasks by itself. A person chooses and starts them." },
  { code: "conditional_autonomy", name: "Conditional autonomy", about: "The robot works by itself in stated conditions, and a person must take over when needed." },
  { code: "high_autonomy_defined_domain", name: "High autonomy in a defined domain", about: "The robot works by itself inside stated limits, without needing a person to take over there." },
] as const;

export const SUPERVISION_STRUCTURES = [
  { code: "teleoperation", name: "A person controls it from elsewhere" },
  { code: "human_in_loop", name: "A person takes part in or approves each task" },
  { code: "human_on_loop", name: "A person watches and can step in" },
  { code: "remote_assistance_on_request", name: "A person helps remotely when asked" },
  { code: "safety_driver_or_observer", name: "A safety driver or observer is present" },
  { code: "none_documented", name: "No human supervision is documented" },
] as const;

export const USE_CONTEXTS = [
  { code: "civil", name: "Civil use" },
  { code: "commercial", name: "Commercial use" },
  { code: "public_safety", name: "Public safety" },
  { code: "security", name: "Security" },
  { code: "defence_policy_level", name: "Defence (policy level only)" },
] as const;

/** One assessment as the database returns it, in the Studio and in published versions. */
export interface AutonomyAssessment {
  id: string;
  mode: string;
  context: string;
  contextLabel: string | null;
  /** The limits it works within (operating domain). */
  domain: string | null;
  supervision: string;
  teleoperationDisclosed: boolean;
  demonstrationOnly: boolean;
  rationale: string;
  claimIds: string[];
}

const nameIn = (list: readonly { code: string; name: string }[], code: string) =>
  list.find((x) => x.code === code)?.name ?? code;
export const modeName = (code: string) => nameIn(AUTONOMY_MODES, code);
export const supervisionName = (code: string) => nameIn(SUPERVISION_STRUCTURES, code);

/** "Commercial use: warehouse inspection". */
export function contextName(a: Pick<AutonomyAssessment, "context" | "contextLabel">): string {
  const context = nameIn(USE_CONTEXTS, a.context);
  return a.contextLabel ? `${context}: ${a.contextLabel}` : context;
}

/** One assessment in a sentence, for Compare. */
export function autonomyText(a: AutonomyAssessment): string {
  return [
    `${contextName(a)}: ${modeName(a.mode)}`,
    a.domain ? `within ${a.domain}` : null,
    supervisionName(a.supervision),
    a.teleoperationDisclosed ? "Teleoperation reported" : null,
    a.demonstrationOnly ? "Demonstration only" : null,
  ]
    .filter(Boolean)
    .join("; ");
}
