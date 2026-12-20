import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import {
  buildConnections,
  layoutGraph,
  STATUS_LABEL,
  type ConnectionsData,
} from "../../../lib/connections";
import { loadPublishedProfiles } from "../../../lib/published-profiles";
import { pageMetadata } from "../../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Connections",
  description:
    "How published robots connect through their capabilities. Every connection comes from a published claim with a word-for-word source quote.",
  path: "/universe/connections",
  siteName: brand.productName,
});

/** Static, refreshed with the catalogue; built only from published snapshots (CON-03). */
export const revalidate = 300;

function Graph({ data }: { data: ConnectionsData }) {
  const g = layoutGraph(data);
  return (
    <svg
      viewBox={`0 0 ${g.width} ${g.height}`}
      className="h-auto w-full max-w-3xl"
      role="img"
      aria-label={`Graph of ${data.capabilities.length} capability classes linked to ${data.robots.length} robots. The list above has the same connections.`}
      data-testid="connections-graph"
    >
      {g.edges.map((e) => (
        <line
          key={e.key}
          x1={e.from.x}
          y1={e.from.y}
          x2={e.to.x}
          y2={e.to.y}
          stroke="currentColor"
          strokeOpacity={0.55}
          strokeWidth={1.5}
          strokeDasharray={e.dashed ? "6 5" : undefined}
        />
      ))}
      {g.capabilities.map((c) => (
        <g key={c.slug}>
          <circle cx={c.x} cy={c.y} r={6} fill="currentColor" />
          <text x={c.x - 12} y={c.y + 5} textAnchor="end" fontSize={14} fill="currentColor">
            {c.name}
          </text>
        </g>
      ))}
      {g.robots.map((r) => (
        <g key={r.slug}>
          <rect x={r.x - 6} y={r.y - 6} width={12} height={12} fill="currentColor" />
          <text x={r.x + 12} y={r.y + 5} fontSize={14} fill="currentColor">
            {r.name}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default async function ConnectionsPage() {
  const result = await loadPublishedProfiles();
  const data = buildConnections(result.kind === "ok" ? result.profiles : []);
  return (
    <div>
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="crumbs text-sm">
            <Link href="/universe">Robotics Universe</Link> / Connections
          </p>
          <p className="ds-eyebrow">How robots relate</p>
          <h1 className="ds-title">Connections</h1>
          <p className="ds-lede">
            Robots grouped by what they can do. Each connection comes from a capability claim in a
            published profile, with its source quoted word for word. Nothing is ranked or scored.
          </p>
        </div>
      </header>

      {result.kind === "error" ? (
        <p className="featured-empty max-w-3xl" data-testid="connections-unavailable">
          We couldn&rsquo;t load the profiles. Please try again later.
        </p>
      ) : data.total === 0 ? (
        <p className="featured-empty max-w-3xl" data-testid="connections-empty">
          No published relations yet. Connections appear when a published profile has a capability
          claim that an editor has put in a capability class.
        </p>
      ) : (
        <>
          <section aria-labelledby="connections-legend" className="mb-8 max-w-3xl">
            <h2 id="connections-legend" className="sr-only">
              How to read this page
            </h2>
            <p>
              {data.total} {data.total === 1 ? "connection" : "connections"} between{" "}
              {data.robots.length} {data.robots.length === 1 ? "robot" : "robots"} and{" "}
              {data.capabilities.length} capability{" "}
              {data.capabilities.length === 1 ? "class" : "classes"}. A capability is{" "}
              <strong>demonstrated</strong>, <strong>claimed by the maker</strong> or{" "}
              <strong>a target</strong>; in the graph, solid lines are demonstrated and dashed lines
              are claimed or targets.
            </p>
          </section>

          <section
            aria-labelledby="connections-list"
            className="mb-10"
            data-testid="connections-list"
          >
            <h2 id="connections-list" className="ds-title mb-4 text-2xl">
              By capability
            </h2>
            <div className="grid gap-6">
              {data.capabilities.map((g) => (
                <section
                  key={g.slug}
                  id={`capability-${g.slug}`}
                  aria-labelledby={`capability-${g.slug}-title`}
                  className="rounded-lg border border-subtle bg-surface p-4"
                >
                  <h3 id={`capability-${g.slug}-title`} className="mb-2 text-xl font-semibold">
                    {g.name}
                  </h3>
                  <ul className="grid gap-3">
                    {g.connections.map((c, i) => (
                      <li key={i}>
                        <p>
                          <Link href={`/universe/${c.robot.slug}`} className="font-semibold">
                            {c.robot.name}
                          </Link>{" "}
                          · {STATUS_LABEL[c.status]}: {c.value}
                        </p>
                        <p className="text-sm text-ink-secondary">
                          <q>{c.quote}</q>
                          {c.source.publisher ? ` (${c.source.publisher})` : null}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </section>

          <details className="mb-10">
            <summary className="cursor-pointer text-lg font-semibold">Show as a graph</summary>
            <div className="mt-4">
              <Graph data={data} />
            </div>
          </details>
        </>
      )}
    </div>
  );
}
