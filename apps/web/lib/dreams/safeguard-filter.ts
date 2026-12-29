import type { ConceptSafeguard } from "../studio/concept-elements";

/** What the browser needs of the safeguards index (DNM-08). Types only are imported, to keep the page small. */
/** The page's wording: readers see what each kind means, not the Studio's hints. */
export const SAFEGUARD_KINDS = [
  { value: "engineering", label: "Engineering", meaning: "Built into the machine, such as an emergency stop." },
  { value: "organisational", label: "Organisational", meaning: "How the people who make or use a machine agree to work." },
  { value: "regulatory", label: "Regulatory", meaning: "Law, and the regulators who supervise it." },
  { value: "international", label: "International", meaning: "Treaties, and rules that countries share." },
] as const;

export const kindLabel = (type: string): string => SAFEGUARD_KINDS.find((k) => k.value === type)?.label ?? type;

export interface IndexedSafeguard extends Omit<ConceptSafeguard, "id"> {
  key: string;
  concepts: { name: string; href: string }[];
}

export interface SafeguardFilter {
  kind: string;
  state: "" | "today" | "proposal";
}

export const filterSafeguards = (items: readonly IndexedSafeguard[], f: SafeguardFilter): IndexedSafeguard[] =>
  items.filter((s) => (!f.kind || s.type === f.kind) && (!f.state || s.exists_today === (f.state === "today")));
