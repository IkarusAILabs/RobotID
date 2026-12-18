# ADR-017: Self-hosted Node.js entry on Hostinger for the web app

**Date:** 2026-12-18 · **Status:** Accepted (records what is running; revisit before the closed beta)
**Related:** [architecture_overview.md](../architecture_overview.md) §0.1 D1, §3, §13, §15 · ADR-002, ADR-008 · backlog PLT-03, PLT-06, PERF-03, OBS-03, OBS-05

## Context
- The design assumed a Vercel-style host: a CDN, tag-based revalidation through a webhook, a `revalidate-dispatch` cron and per-PR preview deployments.
- What runs is different. The site at robotid.ikaruslabs.net is a Node.js app on Hostinger behind its LiteSpeed reverse proxy. Hostinger starts `apps/web/server.js` from the repository root and builds from `main` when someone redeploys from the panel. The repository has no web deploy workflow.
- The architecture review (§0.1, D1) asked for this choice to be recorded with what it means for revalidation, CDN, egress and previews.

## Decision
- The web app is served by `apps/web/server.js`, a custom Node entry that `pnpm start` also runs, so CI's end-to-end tests exercise the production entry file.
- Deploys are manual: after CI passes on `main`, an owner redeploys from the Hostinger panel. The database is deployed separately by `deploy-db.yml` (staging only today).
- Revalidation uses `revalidatePath` from Studio actions and per-page `revalidate` windows. There is no tag cache, no webhook and no revalidation cron.
- There is no CDN in front of static assets beyond what Hostinger provides; 3D assets must stay small (ADR-008 budgets) until one is chosen.
- There are no per-PR preview deployments; review relies on CI (build, e2e, axe, integration against a local Supabase).

## Consequences
- **Positive:** one small entry file, no vendor lock-in to an edge platform, the same file in CI and production.
- **Negative:** a manual deploy step that can leave the live site behind `main` (seen on 2026-12-13, when the site kept the previous build until a later redeploy); no previews; no automatic rollback; uptime and error tracking are not set up (EP-09).
- **Live-site check (2026-12-18):** every build publishes its commit at `/version.json`; `.github/workflows/live-site.yml` runs after CI on `main`, every six hours and on demand, smoke-tests key public routes, and fails once `main` has been ahead of the live site for more than 24 hours.
- **Follow-ups:** automate the deploy itself (Hostinger Git webhook or API) so the check becomes a post-deploy gate (PLT-03); production database workflow with reviewers and a restore drill (OBS-05); CDN and egress decision before real GLBs ship (PERF-03, OBS-03); uptime and error monitoring (EP-09).

## Alternatives considered
- **Vercel or a similar edge platform:** matches the original design (previews, CDN, tag revalidation). Not chosen for now; revisit if previews or CDN egress become blockers.
- **Container on a VPS:** more control, more operations work for a small team. Not chosen.
