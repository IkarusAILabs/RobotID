/**
 * The Dream, Nightmare and Dual use texts of a concept, and its safeguards (STU-09). The section
 * keys are the database's (`content.perspective_section_keys`); the wording is the Studio's.
 */
export interface PerspectivePart {
  key: string;
  label: string;
}

export interface PerspectiveDefinition {
  value: "dream" | "nightmare" | "dual_use";
  label: string;
  hint: string;
  sections: readonly PerspectivePart[];
  /** Fields beside the sections; the keys are those of `studio_save_concept_perspective`. */
  extras: readonly PerspectivePart[];
}

const BOUNDARY =
  "Write about kinds of misuse, motives, consequences and governance only. Never describe a procedure, a setting, a target or a way around a protection. No graphic harm, and no real person as a wrongdoer.";

export const PERSPECTIVES: readonly PerspectiveDefinition[] = [
  {
    value: "dream",
    label: "Dream",
    hint: "What could go well. Do not promise that the fictional machine will exist.",
    sections: [
      { key: "positive_applications", label: "Positive applications" },
      { key: "human_benefits", label: "Human benefits" },
      { key: "scientific_opportunities", label: "Scientific opportunities" },
      { key: "societal_value", label: "Value to society" },
      { key: "environmental_opportunities", label: "Environmental opportunities" },
    ],
    extras: [{ key: "companion", label: "What could go wrong, and who is left out?" }],
  },
  {
    value: "nightmare",
    label: "Nightmare",
    hint: BOUNDARY,
    sections: [
      { key: "potential_misuse", label: "Potential misuse" },
      { key: "safety_failures", label: "Safety failures" },
      { key: "privacy_concerns", label: "Privacy concerns" },
      { key: "governance_failures", label: "Governance failures" },
      { key: "accountability_problems", label: "Accountability problems" },
      { key: "societal_consequences", label: "Consequences for society" },
      { key: "protective_considerations", label: "What protects people" },
    ],
    extras: [
      { key: "companion", label: "What you can do" },
      { key: "content_note", label: "Content note" },
    ],
  },
  {
    value: "dual_use",
    label: "Dual use",
    hint: `The same technology used well and used badly. ${BOUNDARY}`,
    sections: [
      { key: "shared_foundations", label: "The shared technology" },
      { key: "beneficial_application", label: "A beneficial application" },
      { key: "harmful_application", label: "A harmful application" },
      { key: "governance_instruments", label: "The rules that respond" },
    ],
    extras: [
      { key: "who_benefits", label: "Who benefits" },
      { key: "who_bears_risk", label: "Who bears the risk" },
    ],
  },
];

export const findPerspective = (value: string): PerspectiveDefinition | undefined =>
  PERSPECTIVES.find((p) => p.value === value);

/** The name of a missing part, as `editorial.concept_text_gaps` reports it. */
export function missingPartLabel(perspective: string, part: string): string {
  if (part === "safeguards") return "At least three safeguards";
  const p = findPerspective(perspective);
  return [...(p?.sections ?? []), ...(p?.extras ?? [])].find((s) => s.key === part)?.label ?? part;
}

const MAX_SECTION = 3000;
const MAX_EXTRA: Record<string, number> = { content_note: 500 };

/** Reads one perspective's form. Empty parts are allowed: the page lists them as missing. */
export function readPerspective(p: PerspectiveDefinition, read: (name: string) => string) {
  const errors: Record<string, string> = {};
  const take = (part: PerspectivePart, max: number): [string, string] => {
    const value = read(part.key);
    if (value.length > max) {
      errors[part.key] = `${part.label}: use at most ${max.toLocaleString("en-GB")} characters. This has ${value.length.toLocaleString("en-GB")}.`;
    }
    return [part.key, value];
  };
  const sections = Object.fromEntries(p.sections.map((s) => take(s, MAX_SECTION)));
  const extras = Object.fromEntries(p.extras.map((s) => take(s, MAX_EXTRA[s.key] ?? 2000)));
  return { fields: { sections, ...extras }, errors };
}

export const SAFEGUARD_TYPE_OPTIONS = [
  { value: "engineering", label: "Engineering: built into the machine" },
  { value: "organisational", label: "Organisational: how people work with it" },
  { value: "regulatory", label: "Regulatory: law or a regulator" },
  { value: "international", label: "International: treaties and shared norms" },
] as const;

export const SAFEGUARD_STATE_OPTIONS = [
  { value: "today", label: "It exists today" },
  { value: "proposal", label: "It is a design proposal for the fictional machine" },
] as const;

export type SafeguardErrors = Partial<Record<"type" | "response" | "actor" | "state" | "reference", string>>;

export function checkSafeguard(input: { type: string; response: string; actor: string; state: string; reference: string }) {
  const errors: SafeguardErrors = {};
  if (!SAFEGUARD_TYPE_OPTIONS.some((o) => o.value === input.type)) errors.type = "Choose what kind of safeguard it is.";
  if (input.response.length < 5 || input.response.length > 1000) errors.response = "Say what it does, in 5 to 1,000 characters.";
  if (input.actor.length < 2 || input.actor.length > 200) errors.actor = "Say who acts, in 2 to 200 characters.";
  if (!SAFEGUARD_STATE_OPTIONS.some((o) => o.value === input.state)) errors.state = "Choose whether it exists today.";
  if (input.state === "today" && !input.reference) errors.reference = "Name the real law, standard or guidance.";
  else if (input.reference && (input.reference.length < 3 || input.reference.length > 500)) {
    errors.reference = "Use 3 to 500 characters.";
  }
  return {
    errors,
    fields: {
      type: input.type,
      response: input.response,
      actor: input.actor,
      reference: input.reference,
      exists_today: input.state === "today",
    },
  };
}
