/**
 * Claim properties the Studio offers, with their public labels. Claims may use other
 * snake_case properties; those are shown with a label derived from the name.
 */
export const PROPERTY_OPTIONS = [
  { value: "payload_kg", label: "Payload" },
  { value: "mass_kg", label: "Mass" },
  { value: "height_m", label: "Height" },
  { value: "top_speed_m_s", label: "Top speed" },
  { value: "battery_life_h", label: "Battery life" },
  { value: "degrees_of_freedom", label: "Degrees of freedom" },
  { value: "capability", label: "Capability" },
  { value: "deployment", label: "Where it is used" },
  { value: "autonomy", label: "Autonomy and human role" },
  { value: "limitation", label: "Known limitation" },
  { value: "developer", label: "Developer" },
  { value: "first_shown", label: "First shown" },
  { value: "software", label: "Software stack" },
  { value: "safety_standard", label: "Safety standard" },
] as const;

const LABELS = new Map<string, string>(PROPERTY_OPTIONS.map((o) => [o.value, o.label]));

export const PROPERTY_PATTERN = /^[a-z][a-z0-9_]*$/;

/** "top_speed_m_s" → "Top speed m s" when the property has no curated label. */
export function propertyLabel(property: string): string {
  const known = LABELS.get(property);
  if (known) return known;
  const words = property.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Every profile has a software stack section; claims with this property fill it. */
export const SOFTWARE_PROPERTY = "software";

export function isSoftwareClaim(claim: { property: string }): boolean {
  return claim.property === SOFTWARE_PROPERTY;
}
