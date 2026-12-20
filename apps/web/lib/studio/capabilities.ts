import { z } from "zod";

/** Capability classes for Connections (EP-17), as the Studio RPCs return them. */
export interface CapabilityClass {
  slug: string;
  name: string;
  description: string;
  claims: number;
}

const classSchema = z.object({
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  claims: z.number().int().nonnegative(),
});

export const CAPABILITY_SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function parseCapabilityClasses(raw: unknown): CapabilityClass[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r) => {
    const p = classSchema.safeParse(r);
    return p.success ? [p.data] : [];
  });
}

/** claim id → class slug. */
export function parseCapabilityLinks(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(
      (e): e is [string, string] => typeof e[1] === "string",
    ),
  );
}
