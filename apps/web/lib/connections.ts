import type { ProfileSnapshot } from "./profile/snapshot";

/*
 * Connections (EP-17, first slice): robots linked to capability classes through their
 * published capability claims. Built only from published snapshots, so every connection is
 * backed by a published claim with a verbatim quote (CON-03). The layout is computed on the
 * server (CON-01): capability classes in one column, robots in the other.
 */

export type CapabilityStatus = "demonstrated" | "claimed" | "target";

export interface Connection {
  robot: { slug: string; name: string };
  capability: { slug: string; name: string };
  status: CapabilityStatus;
  /** The claim's value, as the profile states it. */
  value: string;
  quote: string;
  source: { publisher: string | null; url: string | null };
}

export interface CapabilityGroup {
  slug: string;
  name: string;
  connections: Connection[];
}

export interface ConnectionsData {
  capabilities: CapabilityGroup[];
  robots: { slug: string; name: string; capabilities: number }[];
  total: number;
}

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, "en");

export function buildConnections(profiles: readonly ProfileSnapshot[]): ConnectionsData {
  const groups = new Map<string, CapabilityGroup>();
  const robots = new Map<string, { slug: string; name: string; capabilities: Set<string> }>();
  let total = 0;
  for (const p of profiles) {
    for (const c of p.claims) {
      if (c.property !== "capability" || !c.capabilityClass || !c.capabilityStatus || c.disputed) continue;
      const ref = c.references[0];
      if (!ref) continue;
      const cap = c.capabilityClass;
      const group = groups.get(cap.slug) ?? { slug: cap.slug, name: cap.name, connections: [] };
      group.connections.push({
        robot: { slug: p.slug, name: p.name },
        capability: { slug: cap.slug, name: cap.name },
        status: c.capabilityStatus,
        value: c.value,
        quote: ref.quote,
        source: { publisher: ref.publisher, url: ref.url },
      });
      groups.set(cap.slug, group);
      const robot = robots.get(p.slug) ?? {
        slug: p.slug,
        name: p.name,
        capabilities: new Set<string>(),
      };
      robot.capabilities.add(cap.slug);
      robots.set(p.slug, robot);
      total += 1;
    }
  }
  const capabilities = [...groups.values()].sort(byName);
  for (const g of capabilities) g.connections.sort((a, b) => byName(a.robot, b.robot));
  return {
    capabilities,
    robots: [...robots.values()]
      .sort(byName)
      .map((r) => ({ slug: r.slug, name: r.name, capabilities: r.capabilities.size })),
    total,
  };
}

/** Wording for a capability status, as shown in the legend and list. */
export const STATUS_LABEL: Record<CapabilityStatus, string> = {
  demonstrated: "Demonstrated",
  claimed: "Claimed by the maker",
  target: "A target, not yet shown",
};

export interface GraphLayout {
  width: number;
  height: number;
  capabilities: { slug: string; name: string; x: number; y: number }[];
  robots: { slug: string; name: string; x: number; y: number }[];
  edges: {
    from: { x: number; y: number };
    to: { x: number; y: number };
    dashed: boolean;
    key: string;
  }[];
}

const ROW = 44;
const PAD = 32;

/** Two columns: capability classes on the left, robots on the right; one row per node. */
export function layoutGraph(data: ConnectionsData, width = 720): GraphLayout {
  const rows = Math.max(data.capabilities.length, data.robots.length, 1);
  const height = PAD * 2 + (rows - 1) * ROW;
  const leftX = Math.round(width * 0.3);
  const rightX = Math.round(width * 0.7);
  const centre = (count: number, i: number) => PAD + ((rows - count) * ROW) / 2 + i * ROW;
  const capabilities = data.capabilities.map((c, i) => ({
    slug: c.slug,
    name: c.name,
    x: leftX,
    y: centre(data.capabilities.length, i),
  }));
  const robots = data.robots.map((r, i) => ({
    slug: r.slug,
    name: r.name,
    x: rightX,
    y: centre(data.robots.length, i),
  }));
  const capAt = new Map(capabilities.map((c) => [c.slug, c]));
  const robotAt = new Map(robots.map((r) => [r.slug, r]));
  const edges = data.capabilities.flatMap((g) =>
    g.connections.map((c) => {
      const from = capAt.get(c.capability.slug)!;
      const to = robotAt.get(c.robot.slug)!;
      return {
        from: { x: from.x, y: from.y },
        to: { x: to.x, y: to.y },
        dashed: c.status !== "demonstrated",
        key: `${c.capability.slug}|${c.robot.slug}|${c.value}`,
      };
    }),
  );
  return { width, height, capabilities, robots, edges };
}
