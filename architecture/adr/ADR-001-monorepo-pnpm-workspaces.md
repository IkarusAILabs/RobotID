# ADR-001: Monorepo with pnpm workspaces

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5)
**Related:** [architecture_overview.md](../architecture_overview.md) §4 · [_conventions.md](../_conventions.md) · ADR-005, ADR-009, ADR-010

## Context
RobotID has one web application but several units that must stay separable and independently testable:
- pure scoring logic that runs only on the server (`packages/scoring`);
- a deterministic case engine (`packages/case-engine`);
- a reusable 3D viewer (`packages/viewer3d`);
- design-system components (`packages/ui`);
- shared generated types (`packages/content-schema`);
- a Research Engine that must never be bundled into the public app (`packages/research-engine`).

The Supabase migrations, RLS policies and Edge Functions also evolve in lockstep with the TypeScript types. The conventions fix the layout. This ADR records why, and adds the enforcement rules.

## Decision
- One Git repository with **pnpm workspaces**. Use a task runner with caching (Turborepo proposed; Nx is the alternative) for `lint`, `typecheck`, `test` and `build` across packages.
- The layout follows `_conventions.md`, plus a proposed `tools/` directory for build-time-only tooling (`asset-pipeline`, `schema-lint`).
- **Import boundaries are lint-enforced** (overview §4). In particular, `apps/web` cannot import `research-engine`, and pure packages cannot perform I/O.
- `packages/content-schema` is generated from the database (Supabase type generation) plus hand-written zod schemas. CI fails if the generated types drift from migrations.
- Versions are pinned at Stage 2 setup. TypeScript and Tailwind versions were not researched in Stage 0 (technical_feasibility.md (internal)).

## Consequences
- **Positive:** atomic changes across schema, types, scoring and UI; one CI pipeline; boundary rules make trust zones visible in code.
- **Negative:** CI must use affected-only builds to stay fast; Edge Functions (Deno) importing workspace packages needs a bundling step [Verify in Stage 2]; `tools/` deviates from the conventions and needs approval.

## Alternatives considered
- **Polyrepo** (separate repos for web, engine, scoring): stronger isolation, but schema/type drift and version-skew risk; rejected.
- **Nx instead of Turborepo:** richer boundary tooling but heavier; acceptable alternative.
- **Research Engine in a separate repo:** considered for isolation. Rejected because it shares `content-schema`; isolation is achieved at the database-role level (ADR-005).

## Links
Overview §4, §16 · [_conventions.md](../_conventions.md) · technical_feasibility.md (internal)
