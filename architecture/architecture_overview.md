# RobotID: architecture overview

**Date:** 2026-12-10 · **Status:** Stage 1 — approved 2026-12-10 (revision 2.5); revision 2.6 (2026-12-10): under-18 re-verification changes applied (#DL162–#DL167; §8.2, §9.3, §10); counsel-dependent items (region, analytics PECR and the retry token, retention, LTBA) marked in §23 · **Brief:** v2.5 · **Owner:** senior software architect

**Implementation review (2026-12-16):** §0.1 compares this design with the code at `main` (`bfe1e39`) and lists the deviations and open architecture decisions. Where §0.1 and a later section disagree, §0.1 describes what is built.

**Companion Stage 1 documents:** [database_design.md](database_design.md) (tables, RLS policies, draft DDL) · [user_journeys.md](user_journeys.md) · [screen_map.md](screen_map.md) · [design_system.md](design_system.md) · [product_backlog.md](product_backlog.md) · risk_register.md (internal) · ADRs in [adr/](adr/) (ADR-001 to ADR-016) · conventions in _conventions.md (internal).

**Authoritative inputs:** revised_product_brief.md (internal) (v2.4), decision_log.md (internal) (DL IDs cited as #DLnn), implementation_impact_assessment.md (internal) (authoritative table names, #DL17), information_architecture.md (internal), dreams_and_nightmares_extension_spec.md (internal), competency_and_progression_framework.md (internal), concerns_register.md (internal), technical_feasibility.md (internal), research_engine_design.md (internal), under18_requirements.md (internal).

> **Stage 1 reconciliation (2026-12-10).** This document was aligned with the other Stage 1 documents after drafting. [database_design.md](database_design.md) is authoritative for schema, table and database-role names: schemas are `account`, `content`, `learning`, `editorial`, `staging`, `ops` (+ helper schema `util`), and `public` holds only views and RPC wrappers exposed through the Data API. The per-runtime Postgres roles idea is kept, with database_design's names (`scoring_service`, `research_service`, `pub_view_owner`, `ops_job`). Product rules set during reconciliation are tagged **[Stage 1 reconciliation — proposed]**. Index and consolidated decisions: [README.md](README.md).

> Stage 1 is documentation only. This document contains no application code and no runnable migrations. Version facts come from `technical_feasibility.md` (all sources accessed 2026-12-10). Anything not established by a Stage 0 source is labelled **[Proposal]** or **[Verify]** (to be confirmed at Stage 2 setup or in the Stage 3 proof of concept). Nothing in this document contains operational, tactical or weapons-related procedural content.

---

## 0. Summary

RobotID is a **content-heavy, mostly-static evidence site with a small, private, server-scored learner layer and a staff-only editorial back office**. The architecture follows from that shape:

1. **One Next.js 16 App Router application** (`apps/web`) serves the public site, the learner app and the `/studio` editorial UI. Published content is cached (Cache Components / ISR-style tags) and revalidated on each publication event. Anything that reads a session renders dynamically (concern C38).
2. **Supabase is the single backend**: Postgres with Row Level Security (RLS) as the primary authorisation layer, Supabase Auth, Storage, Edge Functions and Cron (#DL44; brief §14).
3. **Public reads go only through published views.** Content tables are never exposed directly. A view returns only `status = published` rows (and, for claims, `rank = preferred`) (research_engine_design.md (internal), "four rules").
4. **The learner never scores.** The browser submits answers. A server action forwards them to a scoring Edge Function that runs the pure `packages/scoring` and `packages/case-engine` logic and writes results with a least-privilege database role. RLS denies every client write to score tables (competency_and_progression_framework.md (internal), server-side scoring rule 1).
5. **Nothing publishes without a human.** All content shares one review state machine. A database `publish_entity` function refuses publication unless the required approvals exist, including a **distinct second approver** for sensitive content and every speculative concept. It also refuses content that fails the blocking checks (#DL27, #DL37; IA review workflow; D&N spec §10).
6. **The Research Engine is a separate package and a separate trust zone.** It runs under its own database role (`research_service`), which can write **only** to the `staging` schema. Promotion into reviewable content is a human action in the Studio (#DL37; research engine stage 9).
7. **3D is an optional enhancement over first-class 2D.** The stack is R3F v9 on WebGL with Meshopt/KTX2 GLBs and self-hosted decoders, with render-on-demand. A licence-register gate and content-policy gate sit in the asset pipeline. Real military and security systems cannot carry a 3D asset (`sensitive_system_no_3d`, enforced in the database). Fictional concepts carry non-removable fiction labels in the page, the canvas and burned-in share images (#DL40, #DL76, #DL78, #DL90).
8. **No user-to-user surface exists in the data model.** There is no table whose rows one learner can read for another learner, no public profile, no leaderboard and no AI chat (#DL09, #DL10, #DL12). RLS tests assert this.

These ADRs record the key choices. All are **Accepted** (ADR-001 to ADR-016 approved 2026-12-10, #DL91–#DL161). Section 23 lists the decisions requiring approval.

| ADR | Title |
|---|---|
| [ADR-001](adr/ADR-001-monorepo-pnpm-workspaces.md) | Monorepo with pnpm workspaces |
| [ADR-002](adr/ADR-002-nextjs-app-router-server-actions.md) | Next.js 16 App Router, Cache Components, server actions as BFF |
| [ADR-003](adr/ADR-003-supabase-single-backend.md) | Supabase as the single backend (Pro) |
| [ADR-004](adr/ADR-004-rls-first-authorisation.md) | RLS-first authorisation, schema separation, least-privilege roles |
| [ADR-005](adr/ADR-005-research-engine-staging-only.md) | Research Engine as a separate package with staging-only writes |
| [ADR-006](adr/ADR-006-claim-level-provenance-model.md) | Claim-level provenance model |
| [ADR-007](adr/ADR-007-r3f-v9-webgl-mvp.md) | R3F v9 on WebGL for the MVP; WebGPU deferred |
| [ADR-008](adr/ADR-008-glb-pipeline-self-hosted-decoders.md) | GLB pipeline with licence/policy gates; self-hosted decoders |
| [ADR-009](adr/ADR-009-deterministic-case-engine.md) | One deterministic case engine with typed stages |
| [ADR-010](adr/ADR-010-server-side-scoring.md) | Server-side scoring in a least-privilege Edge Function |
| [ADR-011](adr/ADR-011-no-u2u-leaderboards-ai-chat.md) | No U2U, leaderboards or AI chat, enforced architecturally |
| [ADR-012](adr/ADR-012-fiction-label-content-policy-enforcement.md) | Fiction-label and content-policy enforcement |
| [ADR-013](adr/ADR-013-capability-graph-postgres-adjacency.md) | Capability graph in Postgres adjacency + precomputed layouts |
| [ADR-014](adr/ADR-014-pwa-scope-serwist.md) | PWA scope via Serwist |
| [ADR-015](adr/ADR-015-age-screen-and-session-model.md) | 18+ age screen, sign-in method and anonymous-session model |
| [ADR-016](adr/ADR-016-auth-user-deletion-in-the-database.md) | Auth-user deletion in a database job, not an Edge Function |
| [ADR-017](adr/ADR-017-self-hosted-node-on-hostinger.md) | Self-hosted Node.js entry on Hostinger; manual deploys, no previews or CDN yet |
| [ADR-018](adr/ADR-018-marketplace-scope-and-switch.md) | Marketplace limited to listings and enquiries, behind a switch that is off; replaces ADR-011 in part |
| [ADR-019](adr/ADR-019-marketplace-schema-and-company-roles.md) | Separate `marketplace` schema; roles held per company |
| [ADR-020](adr/ADR-020-supplier-assurance-model.md) | How supplier statements and evidence are described (not built yet) |
| [ADR-021](adr/ADR-021-solutions-drafts-and-locked-copies.md) | A solution is one working draft; what is published is a locked copy |
| [ADR-022](adr/ADR-022-what-publishing-a-listing-means.md) | What is checked before a listing is published: that the company exists and that the text is clear, not the product |
| [ADR-023](adr/ADR-023-marketplace-safeguards.md) | Before outsiders use the marketplace: a recorded decision, suspending a company, reports, a second look at images |
| [ADR-024](adr/ADR-024-objecting-to-a-decision.md) | A company objects once to each decision; somebody who did not decide answers; proposed periods for what is kept |
| [ADR-025](adr/ADR-025-evidence-and-its-review.md) | What companies state about standards and cybersecurity, the documents for it, what a reviewer confirms, and labels worked out when a page is read |
| [ADR-026](adr/ADR-026-commercial-terms-and-openness.md) | Price, delivery and output are dated numbers that a company changes without a new check; terms and openness are part of the locked copy |
| [ADR-027](adr/ADR-027-search-and-comparison.md) | Search starts from the problem, filters tell "no" from "not stated", and a comparison has no scores |
| [ADR-028](adr/ADR-028-enquiries.md) | A buyer writes to one company, whose owners and admins alone read it; staff read one only when it is reported |
| [ADR-029](adr/ADR-029-preparing-to-open.md) | What visitors, search engines, the home page and the menu get once the marketplace is open, and what has to be done before; it cannot be opened yet |
| [ADR-030](adr/ADR-030-visitors-reports-and-search-limits.md) | Visitors report a listing without an account and read the answer with a number; how many searches one of them can run |
| [ADR-031](adr/ADR-031-one-year-for-the-marketplace.md) | The marketplace keeps things for one year after they stop being used; what stays longer and why |

### 0.1 Implementation status and deviations (reviewed 2026-12-16; facts refreshed 2026-12-24)

Review of `main` at `bfe1e39` against this document, the ADRs and the backlog. On 2026-12-24 the counts, D1, D4 and risk 2 were brought up to date with `5b5cb2e`; the rest of the review was not repeated.

**Conforms to the design (verified in code):**

| Design rule | Evidence |
|---|---|
| RLS-first, default-deny, no tables in `public` | `tools/schema-lint` in CI; 93 tables across 87 migrations; 61 pgTAP files with 2,297 planned assertions |
| Server-side scoring (ADR-010) | `supabase/functions/score-attempt`: verifies the token, takes the user from the token, `set local role scoring_service`, scores with `@platform/scoring`, applies progression and badges in one transaction. The web runtime only forwards the reader's token |
| No `service_role` key in any runtime (ADR-016) | Auth-user deletion by `ops.purge_auth_users()` under pg_cron; underage removal and erasure on request delete the Auth row in the same transaction |
| Session reads kept out of cached pages (AD8) | `proxy.ts` matches only auth, profile, workspace, members, studio, `/journey`, `/academy`, `/ready/checks` and `/case-studies`; other public pages are kept for everybody and renewed every five minutes (the page frame asks whether the marketplace is open, ADR-029) |
| Four-eyes publication, staff MFA | Migrations `editorial_core`, `editorial_publish`, `staff_mfa_guard`, `editorial_workflow` |
| Quality gates | CI jobs: lint, typecheck, unit, schema lint, Deno type-check of the Edge Function, build, third-party origin check, JavaScript budget (170 KB gzip per page; no three.js or zod at start), Playwright + axe, LCP/CLS lab check, pgTAP, `db lint`, type-drift check, integration tests on a real Supabase (on `main`, on demand, and on pull requests touching data, sign-in, learning or Studio code), TruffleHog, `pnpm audit`, licence check. `live-site.yml` checks the deployed site every 6 hours (routes, `/health`, sign-in, signed-out redirects, build commit) |

**Deviations from this document (the code is correct; the design text is behind):**

| # | Design says | Built | Action |
|---|---|---|---|
| D1 | Vercel-style host with CDN, `revalidateTag` webhook, `revalidate-dispatch` cron and preview deployments (§3, §13, §15; PLT-06) | A self-hosted Node entry file (`apps/web/server.js`) behind the host's reverse proxy; Studio actions call `revalidatePath`; no webhook, no tag cache, no CDN for GLBs, no per-PR previews | **Recorded in [ADR-017](adr/ADR-017-self-hosted-node-on-hostinger.md) (2026-12-18).** Originally: record the hosting choice in a new ADR (suggested ADR-017) covering revalidation, CDN and egress (PERF-03, OBS-03) and previews. Until then §3 and §13 are aspirational. **2026-12-24:** merges now reach the live site within minutes, before CI has finished (ADR-017 update) |
| D2 | `export-account` Edge Function (§3, §7.7) | The Profile server action calls `account.export_my_data()` directly with the user's JWT | Accepted: same security property, one less runtime. Treat the Edge Function as dropped unless export size forces it |
| D3 | CSP with a per-request nonce (§9.1) | `script-src 'self' 'unsafe-inline'`, no third-party origin (comment in `next.config.ts` calls it interim) | Technical debt, tracked as SEC-06. Needs the nonce spike before the closed beta |
| D4 | `packages/research-engine`, `tools/asset-pipeline`, `e2e/` at the root (§4) | `packages/research-engine` does not exist; `tools/asset-pipeline` has its first slice (licence, policy and budget gates, 2026-12-18); e2e lives in `apps/web/e2e*`. `packages/case-engine` is wired up since 2026-12-21: the player at `/case-studies`, the case tables and the `score-attempt` replay use it | Layout table is a proposal; see backlog §11.0a for what this blocks (real-robot 3D, evidence at scale) |
| D5 | `deploy-db` pushes migrations to the hosted project (§15, §16) | `deploy-db.yml` targets the **staging** environment only; production has no workflow or reviewers yet | **2026-12-18:** `deploy-db-production.yml` (manual, checks CI and staging for the commit, refuses without environment protection rules) and the restore-drill runbook in `supabase/README.md`. Open: creating the production project and running the first drill |
| D6 | Stages 2 to 8 in sequence | Delivery has been slice-based and learner-first (Academy, scoring, badges, data rights) ahead of Stage 3 (3D PoC) and Stage 4 (Research Engine) | Sequence note and status by epic in backlog §11.0a |

**Architecture risks to watch** (none is a defect today):

1. **Public exposure ahead of the release gates.** The site is live. The release plan gates a public release on the DPIA and LTBA sign-off (EXT-07), counsel-reviewed privacy notice and terms (EXT-02, EXT-03), the naming gate (PRD-06) and a closed beta (Increment C). `robots.ts` currently allows indexing of the public pages and the name "RobotID" is in public use (POL-16 forbids that before clearance). Decide and record whether the live site is an editorial preview; if so, disallow indexing and label it until those gates are met, or record the owner's acceptance of the risk. **Owner decision (2026-12-18): the site stays public and indexed; it is not labelled a preview. The owner accepts the risk until EXT-07, EXT-02, EXT-03 and PRD-06 are met.**
2. **Placeholder learning parameters in a live scoring path.** Pass marks, rank thresholds and badge criteria are placeholders and the real item banks (EP-21) do not exist. The engine is sound; awards a reader sees today do not yet mean anything. Label the surfaces, or hold awards behind a flag, until calibration. **Done 2026-12-18:** `/academy`, `/journey` and `/ready` show a provisional notice (`AWARDS_PROVISIONAL`); `/ready/checks` already did. **2026-12-22:** reviewed Recognise and Apply item banks are live for all five competencies; the parameters are still not calibrated.
3. **Early-access readiness content.** Home and Conflict material is served to any signed-in account at `/ready/members` before counsel (EXT-23) and policy review. It is an owner decision (readiness content policy §9) but it relaxes the RDY-05 and RDY-06 acceptance criteria. Give it an expiry date and a review owner.
4. **Hosted function dependencies.** `score-attempt` runs only on Supabase Edge (Deno) and opens its own Postgres connection with `SUPABASE_DB_URL`. Confirm the hosted project grants it the `scoring_service` role and pooling limits (`max: 2`), as the integration job proves locally only.
5. **Backlog has no per-story status.** Progress lives in one prose paragraph (§11.0). §11.0a now gives epic-level status; move to a status column or an issue tracker before the closed beta.
6. **Web code can go live before its database migration, and before CI passes** (added 2026-12-24). The fix, a `live` branch, is built (2026-12-28) and waits for the owner to point the host at it (ADR-017). Until then, new pages must cope with a missing function.

---

## 1. Architecture drivers

| # | Driver | Source | Architectural consequence |
|---|---|---|---|
| AD1 | Every public claim traces to a verified verbatim quote and a human approval | Brief §11; DoD §15; #DL37 | Claim-level provenance model (ADR-006); publish function with blocking checks (§7.3, §19) |
| AD2 | Adults only; neutral DOB age screen as one layer and a record (not the control that keeps children out); LTBA and low-risk assessment in the DPIA; Children's Code-conformant defaults for all users; child-signal monitoring; no U2U; no ad SDKs | Brief §5.1; #DL08, #DL09, #DL162, #DL166; under18 B1–B13 | Age-screen record and LTBA records (ADR-015); no U2U tables (ADR-011); first-party analytics under PECR Sch. A1 para. 5 with opt-out (#DL163); DP complaints route (#DL164); no third-party scripts (CSP) |
| AD3 | Server-side, deterministic, versioned scoring; RLS denies client writes to scores | CPF scoring rules 1–8; #DL31 | `packages/scoring` + scoring Edge Function + `scoring_service` role (ADR-010) |
| AD4 | Second approver for defence, security, medical, Nightmares, real-incident cases, every concept; external review for Dragonfly | Brief §11.2(6); D&N spec §10; #DL27, #DL84 | Approval model with distinct-approver constraint enforced in the database (§7.3) |
| AD5 | Real military and security systems: text and 2D only; concepts in 3D with prohibitions and persistent fiction labels | Brief §12–13; #DL40, #DL76, #DL78, #DL90 | `content_policy_flags` enforced by DB triggers, the asset pipeline and the render layer (ADR-012) |
| AD6 | Mobile 3D budgets unknown; 2D always available; WCAG 2.2 AA | technical_feasibility; #DL43; C16, C17 | Render on demand, LOD, instancing, KTX2, 2D fallback, measured budgets in Stage 3 (ADR-007, ADR-008) |
| AD7 | Research ingestion exceeds cron limits (at most 8 concurrent jobs, each under 10 minutes) | [Supabase Cron](https://supabase.com/docs/guides/cron) (accessed 2026-12-10) via technical_feasibility | Enqueue-only cron; batched workers (ADR-005) |
| AD8 | Cached pages must never leak user data | C38; [Supabase anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous) (accessed 2026-12-10) | Strict split between cached published content and dynamic session islands (§13) |
| AD9 | GLB egress cost (250 GB included on Pro, then USD 0.09/GB) | [Supabase pricing](https://supabase.com/pricing) (accessed 2026-12-10); C39 | Content-hashed immutable GLBs, CDN, load on intent, egress alerts (§20) |
| AD10 | No numerical threat, danger or ranking field anywhere in UI or schema | Brief §7, DoD §15 | Schema lint in CI forbids such columns; sorting only on factual fields (§19) |
| AD11 | One reusable case-study engine; D&N 7-stage challenge is a template | #DL81 | `packages/case-engine` with `stage_type` (ADR-009) |
| AD12 | "Continuously researched" means "dated and re-verified on a published schedule" | #DL20; C18 | Re-verification scheduling in the research engine; `last_verified_at` on claims; Observatory coverage |

---

## 2. System context (C4 level 1)

```mermaid
flowchart LR
  subgraph People
    V["Visitor (anonymous, no session)<br/>reads published content"]
    L["Learner (18+, authenticated)<br/>private progress, quizzes, cases, challenges"]
    S["Staff: editor, senior_editor, admin<br/>(researcher / policy reviewer / learning designer as capabilities)"]
    X["External reviewers<br/>(content-policy, protective-security, safeguarding)<br/>no system account in MVP"]
  end

  D["RobotID platform<br/>(web PWA + Supabase backend + Research Engine)"]

  subgraph External systems
    SRC["Public sources<br/>manufacturer pages, regulators (NHTSA, FDA),<br/>arXiv, news, Menagerie / ROS repos"]
    LLM["LLM provider (Research Engine only)<br/>receives public source text only"]
    ARC["Web archive service<br/>(archived URL per snapshot) [Verify]"]
    MAIL["Transactional email<br/>(Supabase Auth SMTP provider)"]
    CDN["Hosting edge / CDN<br/>(Vercel-style host or equivalent)"]
    GH["GitHub (repo, Actions CI/CD)"]
  end

  V -->|HTTPS| D
  L -->|HTTPS| D
  S -->|HTTPS + MFA| D
  X -.->|review packets exported as PDF by staff| S
  D -->|fetch, snapshot| SRC
  D -->|claim-extraction prompts with snapshot text| LLM
  D -->|archive request| ARC
  D -->|sign-in links, OTP| MAIL
  CDN --- D
  GH -->|deploy, migrations| D
```

**Context rules.**
- No learner data ever goes to the LLM provider, the archive service or any analytics vendor (§10).
- The only third-party runtime origin a learner's browser contacts is the Supabase project. The app, assets, fonts and decoders are self-hosted (§9.2).
- External reviewers work from exported, watermarked review packets in the MVP. Giving them Studio accounts is a decision requiring approval (§23).

---

## 3. Containers (C4 level 2)

```mermaid
flowchart TB
  subgraph Browser["Browser / installed PWA"]
    UI["Next.js client components<br/>(React 19, Tailwind, packages/ui)"]
    V3D["packages/viewer3d<br/>R3F v9 + drei (WebGL), lazy-loaded"]
    SW["Service worker (Serwist)<br/>app shell, decoders, published pages, GLB cache"]
  end

  subgraph Host["Hosting (Vercel-style, region UK/EU)"]
    WEB["apps/web: Next.js 16 App Router<br/>RSC + Cache Components + server actions<br/>public site · learner app · /studio"]
    OG["OG / share-card image route<br/>(burns fiction and AI labels into pixels)"]
  end

  subgraph Supa["Supabase project (Pro, region UK/EU)"]
    AUTH["Supabase Auth<br/>email OTP / magic link, staff MFA"]
    PGR["PostgREST Data API<br/>anon: `public` views + RPC wrappers only;<br/>authenticated: other schemas behind RLS"]
    PG[("Postgres<br/>schemas: public (views/RPC only), account, content,<br/>learning, editorial, staging, ops, util")]
    EF["Edge Functions<br/>score-attempt · export-account<br/>revalidate-dispatch · research-workers (light)"]
    CRON["Supabase Cron (pg_cron)<br/>enqueue-only + observatory snapshots"]
    STO["Storage buckets<br/>assets-3d (public, immutable) · assets-2d (public)<br/>concept-images (private)<br/>snapshots (private) · exports (private, short-lived)"]
  end

  subgraph RE["Research Engine runtime (packages/research-engine)"]
    REW["Batch workers<br/>(Edge Functions for short jobs;<br/>external scheduled runner for crawls/LLM) [Decision]"]
  end

  subgraph CI["GitHub Actions"]
    PIPE["CI/CD: lint, typecheck, tests, RLS tests,<br/>e2e, axe, Lighthouse, migrations, scans"]
    AP["tools/asset-pipeline<br/>URDF/MJCF → GLB, licence + policy gates"]
  end

  UI -->|RSC payloads, server actions| WEB
  V3D -->|GET GLB / KTX2| STO
  SW -.-> WEB
  WEB -->|anon key + user JWT| PGR
  WEB -->|session cookies| AUTH
  WEB -->|user JWT| EF
  PGR --> PG
  EF -->|role scoring_service; user JWT for account functions| PG
  CRON --> PG
  CRON -->|HTTP via pg_net [Verify]| EF
  REW -->|role research_service: staging schema only| PG
  REW -->|snapshots| STO
  PIPE -->|migrations as Postgres owner, CI only| PG
  AP -->|upload content-hashed GLB| STO
  EF -->|revalidateTag webhook (HMAC)| WEB
```

| Container | Technology | Responsibility | Credentials held at runtime |
|---|---|---|---|
| `apps/web` | Next.js 16.x App Router, React 19, TypeScript strict, Tailwind ([Next.js 16.4](https://nextjs.org/blog/next-16-4), accessed 2026-12-10) | Rendering, routing, server actions as a backend-for-frontend (BFF): authentication check, input validation (zod), rate limiting and calls to the Data API or Edge Functions | Supabase **anon key** only; user JWT per request; HMAC secret for the revalidation webhook. **Never the service-role key** |
| PostgREST Data API | Supabase | Read access to `public` views and the RPC wrappers in `public` for learner-owned rows (settings, saved items, private notes, consents) and staff actions; other schemas reachable by `authenticated` only behind RLS (database_design.md §3) | n/a |
| Postgres | Supabase Postgres | System of record; RLS; publish and promotion functions; constraints and triggers that enforce content policy | n/a |
| Edge Functions | Supabase Edge Functions (Deno) | Scoring (`score-attempt`), account export, revalidation dispatch, light research tasks | `score-attempt`: DB user granted the NOLOGIN `scoring_service` role, via pooled connection; `export-account`: the user's JWT calling `account.export_my_data()`; no runtime holds the Auth admin key (ADR-016) |
| Supabase Cron | pg_cron | Enqueue research jobs; nightly Observatory snapshots; re-verification scheduling; retention purges | n/a |
| Storage | Supabase Storage (+ CDN) | GLB/KTX2 and 2D media (public, content-hashed); source snapshots (private); export bundles (private, signed URL, short-lived) | n/a |
| Research Engine | `packages/research-engine` (TypeScript) | Discover, snapshot, resolve, extract, validate, detect conflicts and changes, build review packets | `research_service` Postgres role (staging only); LLM API key; no Auth keys |
| Asset pipeline | `tools/asset-pipeline` (Node; Blender CLI optional) | Conversion, optimisation, validation, licence and policy gates | Storage upload token scoped to asset buckets (CI secret, protected environment) |

---

## 4. Monorepo layout

pnpm workspaces, per _conventions.md (internal) (ADR-001). `tools/` holds build-time tooling that must never ship to the browser; it was proposed here and is now in _conventions.md (internal) (Stage 1 addition).

```text
RobotID/                           # GitHub: IkarusAILabs/RobotID (package scopes stay neutral, DL147)
├─ apps/
│  └─ web/                         # Next.js 16 App Router
│     ├─ app/
│     │  ├─ (public)/              # /, /universe/**, /dreams-nightmares/**, /case-studies/**,
│     │  │                         # /academy/**, /observatory, trust pages
│     │  ├─ (learner)/profile/     # private, dynamic
│     │  ├─ auth/                  # sign-in, sign-up (18+ screen), callback
│     │  ├─ studio/                # staff only, dynamic, noindex, MFA (aal2)
│     │  ├─ api/revalidate/        # HMAC-verified webhook → revalidateTag
│     │  └─ og/[kind]/[slug]/      # share-card images with burned-in labels
│     ├─ server/                   # server-only modules: data access, actions, rate limiting
│     ├─ proxy.ts                  # Next 16 replacement for middleware: auth refresh, CSP nonce, /studio guard
│     └─ sw/                       # Serwist service-worker entry
├─ packages/
│  ├─ content-schema/              # generated DB types + zod schemas (single source for API contracts)
│  ├─ scoring/                     # pure deterministic scoring & progression (no I/O)
│  ├─ case-engine/                 # pure deterministic branching engine; stage types; validators
│  ├─ viewer3d/                    # R3F viewer: Explore/Anatomy/Capability, hotspots, animations,
│  │                               # Dream/Nightmare annotation switch, fiction frame, 2D fallback
│  ├─ ui/                          # design tokens + components incl. label components (design_system.md)
│  └─ research-engine/             # ingestion pipeline; runs outside apps/web
├─ supabase/
│  ├─ migrations/                  # forward-only SQL migrations
│  ├─ policies/                    # RLS policy sources (applied via migrations), one file per schema
│  ├─ tests/                       # pgTAP RLS and constraint tests
│  ├─ functions/                   # Edge Functions: score-attempt, export-account,
│  │                               # revalidate-dispatch, research-* (light workers)
│  └─ seed/                        # synthetic seed data only (never production data)
├─ tools/                          # [Proposal] build-time only
│  ├─ asset-pipeline/              # URDF/MJCF → GLB; licence + policy gates; budget report
│  └─ schema-lint/                 # forbidden-column and policy checks run in CI
├─ e2e/                            # Playwright suites (+ axe)
└─ .github/workflows/              # CI/CD
```

**Dependency rules (enforced by lint import boundaries in CI) [Proposal].**

| Package | May import | Must not import |
|---|---|---|
| `apps/web` | `ui`, `viewer3d`, `content-schema`, `case-engine` (rendering and navigation only) | `research-engine`; the server-side answer-key modules of `scoring` |
| `scoring` | `content-schema` | anything with I/O (no Supabase client, no `fetch`, no `Date.now()`: time is passed in) |
| `case-engine` | `content-schema` | I/O; randomness without an injected seed |
| `viewer3d` | `ui`, `content-schema` | Supabase client (assets and data are passed in as props) |
| `research-engine` | `content-schema` | `scoring`, `case-engine`, `viewer3d`, `ui`; any path that writes outside `staging` |
| Edge Functions | `scoring`, `case-engine`, `content-schema` | `research-engine` (except the `research-*` functions) |

---

## 5. Component view per module

Rendering modes are defined in §13. "Writes via" names the only path by which that module's data changes.

| Module ID | Routes | Main packages and components | Key tables (names per [database_design.md](database_design.md)) | Rendering | Writes via |
|---|---|---|---|---|---|
| `catalogue` | `/universe`, `/universe/[slug]`, `/universe/compare` | Browse/filter, `EvidenceProfile` (11 attributes, never summed), `MaturityLabel`, `SourcesPanel`, version history | `entities`, `entity_aliases`, `entity_relations`, `robot_categories`, `entity_categories`, `autonomy_assessments`, `maturity_labels`, `deployment_statuses`, `profile_editorial_sections`, `profile_versions` | Cached (tag `entity:{id}`, `catalogue`) | Studio publish only |
| `evidence` | Embedded in profiles; `/methods` | `ClaimRow`, `EvidenceClassChip`, `ConfidenceBand`, `ConflictSetView`, "n.p.d." rendering | `claims`, `claim_references`, `sources`, `source_snapshots`, `conflict_sets`, `change_events`, `publication_events` | Cached | Studio publish only |
| `connections` | `/universe/connections` | 2D graph (sigma.js or react-force-graph-2d, ADR-013) with precomputed layout; list/tree fallback | `capability_nodes`, `capability_edges`, `robot_capabilities`, layout snapshot (see database_design.md) | Cached; graph client component lazy-loaded | Studio publish + layout job |
| `assets` | 3D/2D regions of profiles and concepts; `/licences` | `packages/viewer3d`, `Media2D`, `AttributionPanel`, `NonAffiliationNotice`, `FidelityLabel` | `assets_3d`, `assets_2d`, `asset_licences`, `content_policy_flags`, `concept_assets` | Cached shell; viewer client-only on intent | Asset pipeline + Studio |
| `futures` (Dreams & Nightmares; alias "Future Robotics") | `/dreams-nightmares/**` incl. `/dreams-nightmares/articles/[slug]`, `/future-robotics` → redirect | Article template, concept profile template, `FictionLabel` (non-removable), `TierChip`, `TierLegend`, Dream/Nightmare/Dual-Use switch, Human Safeguards index, Technology Foundations | `futures_articles`, `futures_labels`, `futures_signals`, `futures_mitigations`, `speculative_concepts`, `concept_perspectives`, `concept_elements`, `classification_tiers`, `concept_assets` | Cached; challenge route dynamic island | Studio publish only |
| `cases` | `/case-studies`, `/case-studies/[slug]`, `/dreams-nightmares/case-studies` (D&N cases only), `/dreams-nightmares/concepts/[slug]/challenge` (DRAGONFLY's redirects to `/case-studies/project-dragonfly`) | `CasePlayer` (step log, pause/step, no timers), `packages/case-engine` | `case_studies` (+ `template`, `concept_id`), `case_study_stages` (+ `stage_type`), `case_study_options`, `case_study_attempts`, `case_study_responses`, `rubric_criteria`, `rubric_levels`, `rubric_scores`, `challenge_dimensions` | Case content cached; attempt state dynamic | Learner: server action → `score-attempt` |
| `academy` | `/academy`, `/academy/paths/[slug]`, `/academy/quiz/[id]`, `/academy/achievements` | Path/module pages, `QuizPlayer`, retrieval scheduling UI, ranks ("Level n · Name") and badge catalogue | `learning_paths`, `modules`, `quizzes`, `questions`, `question_options`, `quiz_attempts`, `quiz_answers`, `competencies`, `competency_levels`, `competency_alignments`, `competency_evidence`, `user_progress`, `retrieval_schedule`, `progression_levels`, `badges`, `user_badges`, `learning_lenses`, `user_unlocks`, `achievement_types`, `special_achievements`, `user_special_achievements` | Catalogue pages cached; quiz runtime dynamic | Learner: server action → `score-attempt` |
| `observatory` | `/observatory` | What changed, status board (4 columns), regulation tracker, coverage and gaps, open conflicts; fixed framing caption | `observatory_snapshots`, `publication_events`, `change_events`, `corrections`, `gap_records` (aggregates only) | Cached (tag `observatory`), refreshed by cron | Cron snapshot function |
| `profile` | `/profile` | Dimension profile (five bars), rank criteria, badges and evidence, special achievements row, lenses, saved items, private notes, settings, export/delete | `account.users`, `account.user_profiles`, `account.consent_records`, `learning.user_progress`, `learning.competency_evidence`, `learning.user_badges`, `learning.user_special_achievements`, `learning.user_unlocks`, `learning.saved_items`, `learning.private_notes` | **Dynamic, never cached**, `private, no-store` | Settings/notes: RLS-guarded RPC; scores: never from client |
| `studio` | `/studio/**` incl. `/studio/admin/roles`, `/studio/admin/accounts` | Queue, review packets, claim/entity/source editors, autonomy sign-off, concept editor, asset register, case builder, item bank and rubrics, reviews, publication history, corrections, licences | `reviews`, `staff_roles`, `corrections`, all content tables (draft), `staging.*` (read) | Dynamic, noindex, MFA | Server actions → editorial RPCs (`transition_status`, `record_review`, `publish_entity`, `accept_claim_proposal`, `decide_merge`; database_design.md §10.4) |
| `research-engine` | none public; Studio "Research queue" reads its output | `packages/research-engine` stages 1–8 | `staging.discovery_leads`, `staging.sources`, `staging.source_snapshots`, `staging.entity_mentions`, `staging.merge_candidates`, `staging.claim_proposals`, `staging.claim_proposal_references`, `staging.gap_records`, `staging.agents`, `staging.activities`; source-change rows go to `editorial.change_events` via trigger | n/a | `research_service` role, staging only |
| `auth` | `/auth/sign-in`, `/auth/sign-up`, `/auth/callback` (`/auth/reset` not built — passwords not approved, #DL98) | Neutral DOB screen, terms acceptance, OTP / magic link | `account.age_screen_records`, `account.users`, `account.consent_records`, Supabase `auth.users` | Dynamic | Auth + `account.record_age_screen` RPC (via `public` wrapper) |
| `trust` | `/about`, `/methods`, `/content-policy`, `/corrections`, `/accessibility`, `/licences`, `/privacy`, `/terms` | Static pages; public corrections log; "report an error" form (private to editors, not U2U) | `corrections`, `asset_licences` (public projection) | Static/cached | Studio; error reports via rate-limited server action into the editors' inbox |

**Placement of staging tables.** The research-engine design and the IIA list use one set of names for both proposed and published evidence. The trust boundary is at the schema level: `staging.*` holds engine output, and `content.*` holds editor-owned and published rows. Per [database_design.md](database_design.md) §7.13 (authoritative), proposed claims are `staging.claim_proposals` / `staging.claim_proposal_references`, promoted by `editorial.accept_claim_proposal()` into `content.claims` / `content.claim_references`; `sources` and `source_snapshots` live in `staging`.

---

## 6. Data-access architecture

### 6.1 Schemas and exposure

| Schema | Contents | Exposed via Data API? | Who can write |
|---|---|---|---|
| `public` | **No tables.** Published read views (owned by `pub_view_owner`), owner-only `my_*` views (`security_invoker`), thin RPC wrappers over definer functions in other schemas | **Yes**: `anon` and `authenticated` | Nobody directly; wrappers call definer functions |
| `account` | `users`, `user_profiles`, `age_screen_records`, `data_subject_requests`, `consent_records` | `authenticated` only, RLS: own rows | Definer functions (age screen, sign-up trigger, export/delete); learner updates own settings |
| `content` | Catalogue, evidence, futures, concepts, cases, academy content, assets, licences, policy flags, badge/achievement definitions (all states) | `authenticated` only, RLS: staff; public reads go through `public` views | Staff via Studio (RLS) and `editorial` definer functions; migrations |
| `learning` | Attempts, answers, responses, rubric scores, evidence, progress, ranks, awards, unlocks, saved items, private notes, Contribute artefacts | `authenticated` only, RLS: own rows, read-only except saved items and notes | Learners via functions for raw responses; scores only via functions executable by `scoring_service` |
| `editorial` | `staff_roles`, `reviews`, `profile_versions`, `publication_events`, `change_events` (row-level audit), `corrections`, `error_reports`, `policy_parameters` | `authenticated` only, RLS: staff (learners may insert error reports) | Staff definer functions; triggers; append-only where stated |
| `staging` | Research Engine output (`sources`, `source_snapshots`, `claim_proposals`, …) | `authenticated` only, RLS: staff; `research_service` connects directly | `research_service`; editors update review fields |
| `ops` | `observatory_snapshots`, `job_runs`, `child_use_signals`, `underage_account_removals`, `analytics_events`, `rate_limits` | No (published via `public.observatory_*` views; staff RPCs) | Cron (`ops_job`), definer functions |
| `util` | Helper functions only | No | Migrations |

**Audit (formerly a separate `audit` schema in this draft).** database_design.md has no `audit` schema. The audit trail maps to: `editorial.change_events` (trigger-written row-level audit, including `staff_roles` changes and admin learner look-ups), `editorial.reviews` and `editorial.publication_events` (approvals, publish, rollback), `account.data_subject_requests` (export/erasure tombstones), `ops.underage_account_removals`, `ops.job_runs` (re-scoring and batch runs) and the Supabase Auth audit log for staff sign-in and MFA events [Verify retention] (database_design.md §11).

Published views in `public` are owned by `pub_view_owner` with `security_invoker = false`, and every base table carries a `FOR SELECT TO pub_view_owner` policy restricted to published rows, so a view that forgets its filter still returns only published rows; the `my_*` views are `security_invoker = true` (database_design.md §3, §9.3). RLS is enabled and forced with **deny-by-default** on every table in every schema, including tables that no API role can reach. This gives defence in depth if exposure settings drift.

### 6.2 Database roles

| Role | Kind | Grants (summary) |
|---|---|---|
| `anon` | Supabase API role | `USAGE` on `public` only; `SELECT` on published views (published content only) |
| `authenticated` | Supabase API role | As `anon`, plus own rows in `account`/`learning` through RLS and `public` RPC wrappers (`auth.uid()` = owner). **No** INSERT/UPDATE on any score table |
| staff (role within `authenticated`) | `editorial.staff_roles` row + JWT claim | Studio RPCs as permitted by role and capability; checked inside each function by table lookup, not only by the JWT claim |
| `scoring_service` | NOLOGIN role granted to the `score-attempt` Edge Function's DB user | `EXECUTE` only on `learning.apply_score_result()` and the progression functions, which read answer keys and write attempts, rubric scores, evidence, progress, ranks, awards and unlocks |
| `research_service` | Postgres LOGIN role (Research Engine only), `NOBYPASSRLS` | `INSERT`/`UPDATE`/`SELECT` on `staging.*`; `SELECT` on `content.entities` and `content.entity_aliases` (published identity data, for resolution); nothing else |
| `pub_view_owner` | NOLOGIN owner of `public` views | `SELECT` on published rows only (policy `TO pub_view_owner`) |
| `ops_job` | NOLOGIN role used by pg_cron | Grants on `ops` and named maintenance functions |
| Migration owner | Project Postgres owner (`postgres`), CI migration job only | DDL; owns schemas |
| Supabase `service_role` | Platform key | **Not deployed to any runtime** (ADR-016 removed the last proposal that needed it); held in a protected GitHub environment |

Account export and deletion need no separate login role (this draft's earlier `account_admin`): they run as SECURITY DEFINER functions `account.export_my_data()` and `account.delete_my_account()` under the caller's JWT, and the final `auth.users` deletion runs in `ops.purge_auth_users()` (ADR-016). Earlier names map as `scoring_writer` → `scoring_service`, `migration_owner` → Postgres owner (CI only).

The role model maps to the conventions roles (`anon`, `learner` = `authenticated` with a passed age screen, `editor`, `senior_editor`, `admin`, `research_service`). [Stage 1 reconciliation — proposed] The IA's finer roles become **capability flags** in `editorial.staff_roles.capabilities` (`creation_approval` = named editorial lead, shown as `is_editorial_lead` in UI docs; `policy_review`; `asset_review`; `learning_design`; `artefact_review`), held by `editor` or `senior_editor` (§8.3). "Researcher" needs no capability: any `editor` can research. This reconciles an inconsistency between the inputs; see §22.

---

## 7. Request and data flows

### 7.1 Public read of published content

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant E as Host edge / CDN
  participant W as apps/web (RSC, 'use cache')
  participant A as PostgREST (public views)
  participant P as Postgres (content.* + RLS)
  B->>E: GET /universe/unitree-g1
  alt cache hit (tagged entity:123)
    E-->>B: HTML + RSC payload (no cookies read)
  else miss or revalidated
    E->>W: render
    W->>A: GET public.evidence_profiles?slug=... (anon key, no user JWT)
    A->>P: SELECT via published view (owner pub_view_owner)
    P-->>A: rows WHERE status='published' AND rank='preferred'
    A-->>W: JSON
    W-->>E: cached output (cacheTag entity:123, catalogue)
    E-->>B: response
  end
  Note over B,W: Session-dependent UI (e.g. "saved" star) is a separate dynamic island<br/>inside Suspense, never inside a cached boundary
```

Rules:
- Cached functions receive **no** cookies or headers. A CI lint plus a code-review checklist forbid `cookies()` and `headers()` inside `'use cache'` scopes.
- Missing required attributes render as "not publicly documented". Open conflict sets render both values with their sources and dates (research_engine_design.md (internal)).

### 7.2 Learner progress write with server-side scoring

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser (QuizPlayer / CasePlayer)
  participant W as apps/web server action
  participant F as Edge Function score-attempt
  participant P as Postgres (learning.*, content.*)
  B->>W: submitAnswers(attemptId, structured responses) [no scores, no keys]
  W->>W: verify session (getUser), age screen passed, zod-validate payload, rate limit
  W->>F: POST /score-attempt (user JWT, idempotency key)
  F->>F: verify JWT; resolve user_id from token, never from body
  F->>P: (scoring_service) load item versions, answer keys / acceptable sets, scoring_rule_version
  F->>F: packages/scoring + packages/case-engine (pure, deterministic)
  F->>P: one transaction: INSERT attempt rows, rubric_scores, competency_evidence;<br/>UPDATE user_progress; awards if criteria + spaced re-check met
  P-->>F: committed (unique(idempotency key) prevents double-scoring)
  F-->>W: feedback payload (rationale per option; no hidden-key leakage for held-out items)
  W-->>B: render feedback; revalidatePath('/profile') not needed (dynamic)
```

- **Answer keys and acceptable sets are never sent to the browser.** Case definitions split into a public render part and a server-only scoring part (ADR-009).
- Every evidence row stores `scoring_rule_version` and `item_version` (CPF rule 2). Re-scoring is a batch Edge Function run by an admin and is itself audited.
- Six D&N challenge dimensions are stored per evidence row together with the core competency they roll up to. The Safety-awareness level needs criteria met on **both** Risk awareness and Human safety (dreams_and_nightmares_extension_spec.md (internal) §8.3; #DL80).
- Activity never earns anything. Viewing a Nightmare or a 3D model writes **no** evidence row (#DL35; brief §9 rule 7).

### 7.3 Editorial workflow: draft → review → second approval → publish

All content types share one state machine (IA "Review workflow"). Concepts add a creation gate and an external-review gate (D&N spec §10).

```mermaid
stateDiagram-v2
  [*] --> ConceptProposal: speculative concept only
  ConceptProposal --> Draft: creation approval (named editorial lead)
  [*] --> Draft: all other content
  Draft --> AutomatedChecks: transition_status(automated_checks)
  AutomatedChecks --> Draft: blocking check fails
  AutomatedChecks --> EditorialReview
  EditorialReview --> Draft: changes requested
  EditorialReview --> Approved: no sensitive flag
  EditorialReview --> PolicyReview: sensitive flag (defence, security, medical, misuse text, Nightmare, case study, every concept)
  PolicyReview --> Draft: info-hazard / balance / imagery issue
  PolicyReview --> SecondApproval: uplift test recorded in writing
  SecondApproval --> ExternalReview: first concepts, high-sensitivity concept, Dragonfly case + DRAGONFLY profile/3D/NIGHTMARE view, first military entry
  SecondApproval --> Approved
  ExternalReview --> Draft: changes required
  ExternalReview --> Approved: sign-off recorded by staff
  Approved --> Published: publish_entity() → immutable version + publication_event
  Published --> DueForReverification: interval elapsed / source hash changed / linked foundation claim changed
  DueForReverification --> EditorialReview
  Published --> Superseded
  Published --> Corrected: public correction logged
  Corrected --> Published
```

**Database enforcement (`editorial.publish_entity(item)`, a SECURITY DEFINER function; database_design.md §10.5) [Proposal]:**

1. The caller holds `editor` or above and has MFA (`aal2` claim).
2. All **blocking checks** pass for the content type (§19.2). They are re-run inside the transaction and not trusted from the UI.
3. Approvals exist for every required stage. If `second_approval_required` is set, there is a `senior_editor` approval whose approver differs from **both** the author and the first approver (enforced by constraint trigger on `editorial.reviews`). [Stage 1 reconciliation — proposed] There is no override: if no independent `senior_editor` is available, the item waits. If `external_review_required`, an external sign-off record exists.
4. The function writes an immutable `profile_versions` row (or the equivalent version row for other types) listing exact claim IDs and ranks, then a `publication_events` row; triggers append `editorial.change_events` rows; all in one transaction.
5. After commit, the Studio server action calls `revalidateTag()` for the affected tags. A `revalidate-dispatch` cron reconciles any `publication_events` row that has not been acknowledged (at-least-once revalidation).

Rollback publishes a new event with `rollback_of` pointing at the earlier version. Nothing is edited in place.

### 7.4 Research Engine ingestion (staging only)

```mermaid
sequenceDiagram
  autonumber
  participant C as pg_cron
  participant Q as staging.discovery_leads (queue table + SKIP LOCKED; pgmq if available)
  participant R as research-engine worker (research_service role)
  participant S as Storage (snapshots, private)
  participant L as LLM provider
  participant P as Postgres staging.*
  participant ED as Editor in /studio
  participant K as content.* (editorial functions)
  C->>Q: enqueue discovery / re-verification batches (budget_class, priority)
  R->>Q: claim batch (visibility timeout)
  R->>R: fetch source; record fetch_mode (full / snippet_only / blocked / binary_unparsed)
  R->>S: store normalised text + content hash
  R->>P: INSERT source_snapshots, entity_mentions, merge_candidates
  R->>L: extraction prompt with snapshot text as quoted data (no tools, no outside knowledge)
  L-->>R: proposed claims + verbatim spans
  R->>R: mechanical quote check vs normalised_text; class by rule; confidence T×A×R×C;<br/>defence content filter drops payload/targeting/countermeasure spans
  R->>P: INSERT claim_proposals, claim_proposal_references(quote_verified), gap_records, activities (PROV)<br/>(source-change rows reach editorial.change_events by trigger)
  ED->>K: editorial.accept_claim_proposal(proposal_id) — human action, MFA
  K->>P: read staging rows (definer function)
  K->>K: copy into content.claims with status in_review; link review packet
  Note over R,K: research_service has no grant on content.* or editorial.*<br/>so it cannot approve, promote or publish
```

- **Budgets and gaps.** Each lead carries `budget_class` and `budget_spent`. When a budget is exhausted, the worker writes a `gap_records` row rather than skipping silently (research_engine_design.md (internal), "Lessons").
- **Prompt-injection posture.** Source text is data. Any instruction-like text in a snapshot is flagged, and the extractor has no tool access (guardrail 6).
- **Runtime choice.** Light tasks (hash comparison, scheduling) run in Edge Functions. Crawls and LLM extraction run in an external scheduled runner (e.g. a GitHub Actions scheduled job or a small container) because Edge Function CPU and wall-clock limits were not fetched in Stage 0 (technical_feasibility.md (internal)) [Decision, §23].
- **Fuzzy entity matches never merge automatically.** They go to `merge_candidates` for human review.

### 7.5 3D asset pipeline (real robots and fictional concepts)

```mermaid
flowchart LR
  subgraph In["Inputs"]
    U["URDF / MJCF at pinned commit<br/>(Menagerie, manufacturer ROS pkgs)"]
    CM["Commissioned concept model<br/>(glTF/Blend) + provenance log"]
  end
  LG{"Licence register gate<br/>asset_licences complete?<br/>SPDX on allowlist? per-model LICENSE hash matches?<br/>NOTICE + statement of changes? not on deny list?"}
  PG{"Content-policy gate<br/>entity.sensitive_system_no_3d = false?<br/>commercial configuration only?<br/>concept: prohibitions checklist, likeness &<br/>real-military resemblance review, uplift test"}
  CV["Convert<br/>urdf-loader → GLTFExporter, or Blender import<br/>named joint nodes preserved"]
  OP["Optimise (glTF Transform v4.5.0)<br/>weld · dedup · simplify · meshopt · KTX2 (ETC1S colour, UASTC normals)<br/>LOD0–LOD2 · decal stripping (manual step)"]
  VA{"Validate<br/>glTF validator · named nodes present for hotspots/animations<br/>triangle & draw-call report vs budget · texture memory estimate"}
  UP["Upload content-hashed files<br/>assets-3d/{asset}/{hash}.glb<br/>Cache-Control: immutable"]
  DB["assets_3d row (draft)<br/>+ budget report + 2D fallback IDs"]
  RV["Studio asset review → publish"]
  U --> LG
  CM --> LG
  LG -- fail --> X1["Blocked: build fails"]
  LG -- pass --> PG
  PG -- fail --> X2["Blocked"]
  PG -- pass --> CV --> OP --> VA
  VA -- fail --> X3["Blocked"]
  VA -- pass --> UP --> DB --> RV
```

- **Deny list** (build-blocking): NVIDIA Isaac Sim assets; Sketchfab Editorial assets; Universal Robots "Graphical Documentation" meshes until counsel reviews them (#DL40; technical_feasibility.md (internal)).
- **Database backstop.** A trigger on `assets_3d` refuses to link an asset to an entity flagged `sensitive_system_no_3d`. A trigger on publication refuses an asset whose licence record is incomplete (§19). The pipeline gate is the first line and the database is the last.
- **Concept assets** carry the `asset_provenance_log` fields: creators, AI involvement, tools and terms check, human contributions, IPTC digital source type, C2PA manifest status, policy check, likeness check and uplift review (D&N spec §7.4). For **2D concept images**, the pipeline signs a C2PA manifest where feasible and stores its hash. For **3D**, C2PA coverage of glTF is unverified, so the record states "not supported or not verified" (D&N spec §7.4). Visible labels are always required because metadata can be stripped (C50).
- **Fiction watermark in the canvas.** The concept viewer renders the "SPECULATIVE CONCEPT — FICTIONAL" watermark as scene geometry or overlay inside the canvas, so it survives screen capture (IA labelling surfaces).
- Stage 3 must prove the pipeline end-to-end on Unitree G1, Spot and Franka FR3, plus one commissioned concept with an animated configuration rig, plus a SWARM instancing test (IIA roadmap).

### 7.6 Observatory snapshots via cron

```mermaid
sequenceDiagram
  participant C as pg_cron (nightly, plus after each publication batch)
  participant P as Postgres
  participant F as revalidate-dispatch
  participant W as apps/web
  C->>P: SELECT ops.build_observatory_snapshot(now())
  P->>P: aggregate ONLY published content: counts with denominators, coverage date,<br/>status moves, re-verified/deprecated claims, corrections, open conflicts, gaps
  P->>P: INSERT observatory_snapshots (immutable, dated)
  C->>F: HTTP (pg_net) [Verify availability]
  F->>W: POST /api/revalidate (HMAC) tags=[observatory]
```

The snapshot function cannot read `staging.*`, so unreviewed engine output never reaches public counts. Military systems are filtered off by default in the status board (IA Observatory). The fixed framing caption is a UI constant, not data.

### 7.7 Account lifecycle (sign-up, export, delete)

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser
  participant W as apps/web
  participant AU as Supabase Auth
  participant P as Postgres
  participant F as Edge Functions
  B->>W: /auth/sign-up: neutral DOB entry (no cut-off hint) + 18+ terms
  W->>P: account.record_age_screen(dob, screen_version, terms_version) via public wrapper, before any session
  P->>P: compute outcome; DOB discarded; store outcome only (age_screen_records)
  P-->>W: age_screen_id + outcome (same neutral response shape either way)
  alt outcome = not passed
    W-->>B: neutral message; no session, no account; retry discouraged [Proposal]
  else passed
    W->>AU: signInWithOtp(email, metadata.age_screen_id)
    AU-->>B: email OTP / magic link
    B->>W: /auth/callback
    Note over AU,P: trigger on auth.users creates account.users only with a passed, unclaimed screen
  end
  B->>W: /profile → "Export my data"
  W->>F: export-account (user JWT)
  F->>P: account.export_my_data() with the user's JWT (definer function)
  F-->>B: signed URL to JSON bundle (expires quickly; bundle purged by cron)
  B->>W: /profile → "Delete my account" (re-authenticate)
  W->>P: account.delete_my_account('DELETE') (user JWT): status pending_deletion, 14-day grace (#DL123)
  Note over P: daily ops.purge_pending_deletions(): cascades learning rows; data_subject_requests tombstone (no personal data)
  Note over W,P: explicit erasure request: account.request_erasure() logs a due date one month ahead, admin erases by then (DL165). Underage removal: ops.remove_underage_account() erases at once with no grace window
  P->>P: ops.purge_auth_users() deletes the auth.users row (ADR-016)
```

---

## 8. Authentication and authorisation

### 8.1 Authentication

| Topic | Design |
|---|---|
| Learner sign-in | Supabase Auth email OTP / magic link [Proposal]. No passwords means no password storage risk and no cognitive test (WCAG 2.2 SC 3.3.8). Passkeys are later [Verify Supabase support] |
| Bot protection | Supabase's invisible CAPTCHA options (hCaptcha or Turnstile) on sign-up and OTP request avoid puzzle challenges ([Supabase anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous), accessed 2026-12-10). This adds a third-party origin, which is a privacy trade-off [Decision, §23] |
| Staff | Same Auth with **TOTP MFA mandatory**. `/studio` and all editorial RPCs require `aal2`. Sessions are shorter for staff [Proposal] |
| Sessions | `@supabase/ssr`-style cookie sessions refreshed in `proxy.ts` (Next 16 replaces middleware with `proxy.ts`, per [Next.js 16](https://nextjs.org/blog/next-16), accessed 2026-12-10). Server code calls `getUser()` (server-verified), never trusts an unverified session object |
| Anonymous sign-in | See ADR-015. **Recommended:** reading published content needs **no session at all**. [Stage 1 reconciliation — proposed] The neutral age screen precedes **any** session, including an anonymous one: interim anonymous progress (feature matrix "S") starts only after a passed screen, whose `age_screen_id` the account trigger requires. RLS policies check `is_anonymous` where conversion matters |

### 8.2 The 18+ age-screen record (LTBA hook)

[Stage 1 reconciliation — proposed] Stored in `account.age_screen_records` (database_design.md §7.1): `outcome`, `screen_version`, `terms_version`, `screened_at`, `claimed_at`; `account.users.age_screen_id` links it (NOT NULL). **The date of birth is never stored** (computed and discarded inside `account.record_age_screen()`). The screen precedes **any** session, anonymous or permanent, and **staff accounts pass it too** (no staff exemption); only the outcome is recorded. The record supports the LTBA evidence (under18 B1, B5), the underage-removal process (B6) and the re-assessment trigger. If counsel requires stored DOB or a stronger method, the schema leaves room for `age_assurance_provider_ref` (§23).

**Revision 2.6 (#DL162).** The screen is **one layer and a record, not the control that keeps children out**: self-declaration cannot stop a child who lies. The adults-only position rests on the records kept with ADR-015 and in the DPIA: (a) the LTBA assessment using the ICO "more than a de minimis or insignificant number of children" test; (b) the assessment that processing presents minimal risk to children (no U2U, no leaderboards, no AI chat, no profiling, minimal data); (c) Children's Code-conformant defaults applied to **all** users (ADR-015 lists the standards). Escalation rule: age assurance beyond self-declaration if child-use signals appear or before any higher-risk feature (U2U, AI chat, leaderboards or public profiles, profiling). The basis of the 24-hour retry token (PECR Sch. A1 para. 4 or consent) is a counsel question (#DL163).

### 8.3 Roles

| Role | Holder | Can | Cannot |
|---|---|---|---|
| `anon` | Anyone | Read published content via `public` views | Any write except the rate-limited "report an error" action |
| `learner` | Authenticated adult with a passed age screen | Own preferences, saved items, private notes; submit attempts | Write any score, award or progress row; read any other user's rows |
| `editor` | Staff | Draft, edit, run checks, first approval, promote from staging. Capability flags (database_design.md §4): `creation_approval` (editorial lead), `policy_review`, `asset_review`, `learning_design`, `artefact_review` | Act as second approver; publish sensitive content alone; manage roles |
| `senior_editor` | Staff | Everything `editor` can do, plus second approval and publish | Second-approve own work or work they first-approved; no override when no independent senior editor is available |
| `admin` | Small ops group | Role management, retention jobs, re-scoring runs, underage removals | Bypass the approval rules (the publish function applies them to admins too) |
| `research_service` | Research Engine runtime | Write `staging.*` | Read learner data; touch `content.*` / `editorial.*` |

Role claims reach the JWT through a Supabase Custom Access Token hook [Verify]. Authorisation inside database functions **re-reads `staff_roles`**, so a revoked role takes effect before the token expires.

### 8.4 RLS strategy

1. **RLS enabled and forced on every table. Deny by default.** No `USING (true)` policy on any base table.
2. **Public reads** only through `public` views whose base-table policies admit `status = 'published'` (and `rank = 'preferred'` for claims).
3. **Owner-only learner data**: `USING (user_id = auth.uid())` for SELECT; writes only for preference, saved-item and private-note tables, and only via RPC with column allow-lists.
4. **Score tables**: no INSERT/UPDATE/DELETE policy for `authenticated`. Only functions executable by `scoring_service` write them (CPF rule 1).
5. **Staff**: policies call `util.has_staff_role(...)` and capability checks on `editorial.staff_roles`, SECURITY DEFINER STABLE helpers (database_design.md §4, §9).
6. **No cross-user reads**: a pgTAP suite seeds two learners and asserts zero visibility across them for every `learning.*` and `account.*` table (ADR-011).
7. **Policy tests are a merge gate** (§16).

---

## 9. Security

### 9.1 Target and controls

**Target: OWASP ASVS Level 2.** The ASVS version should be the latest stable release at the start of Stage 2; it was not verified in Stage 1 ([OWASP ASVS project](https://owasp.org/www-project-application-security-verification-standard/), not fetched in Stage 1 [Verify]).

| Area | Control |
|---|---|
| Access control | RLS-first (§8.4); definer functions with `search_path` pinned; Studio MFA; no service-role key in web runtime |
| Input handling | zod schemas from `packages/content-schema` at every server action and Edge Function boundary; parameterised queries only; Markdown rendering with an allow-list sanitiser for editorial rich text |
| Output and headers | CSP (§9.2), HSTS with preload, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying camera, microphone, geolocation and payment, `frame-ancestors 'none'` |
| CSRF | Server actions' built-in origin checks plus SameSite=Lax cookies; Edge Functions accept only bearer JWT |
| Rate limits | Supabase Auth's built-in limits on OTP and sign-up; app limits (token bucket in `ops.rate_limits` keyed by user ID or hashed IP; database_design.md §7.14) on attempt submission, error reports, export and delete; host WAF rules for burst traffic [Verify host features] |
| Secrets | Per-environment secrets in the host and in GitHub Environments with required reviewers for staging and production; GitHub secret scanning and push protection; quarterly rotation of DB login-role passwords; LLM key only in the research runtime |
| Supply chain | Lockfile-pinned dependencies, Renovate, OSV/`pnpm audit` gate, CycloneDX SBOM per release, licence allow-list (§16), self-hosted decoders and fonts |
| Audit logging | Append-only tables per database_design.md §11 (no separate `audit` schema): `editorial.change_events` (role changes, promotion from staging, asset-register changes, admin look-ups), `editorial.reviews` and `publication_events` (review decisions, publish/rollback), `ops.job_runs` (re-scoring runs), `account.data_subject_requests` (exports, deletion tombstones, erasure requests and DP complaints), `ops.underage_account_removals`; staff sign-in and MFA events from the Supabase Auth audit log [Verify retention]. No learner content in audit payloads |
| LLM safety (Research Engine) | Snapshot text as quoted data; no tools; quote-or-reject; defence-content filter; full PROV activity records; never auto-publish (research_engine_design.md (internal) guardrails 1–10) |
| DAST | OWASP ZAP baseline scan against staging on each release candidate [Proposal] |

### 9.2 Content Security Policy

```text
default-src 'self';
script-src 'self' 'nonce-{per-request}' 'strict-dynamic' 'wasm-unsafe-eval';   # dynamic routes
worker-src 'self' blob:;                       # Basis/KTX2 and Draco/Meshopt decoders run in workers
connect-src 'self' https://{project}.supabase.co;
img-src 'self' data: blob: https://{project}.supabase.co;
style-src 'self' 'unsafe-inline';              # [Verify] tighten if Tailwind/Next allow
font-src 'self';
object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';
upgrade-insecure-requests;
```

- Nonces need per-request rendering. **Cached public pages** use a nonce-free variant (`script-src 'self' 'wasm-unsafe-eval'`) and rely on Next's same-origin script chunks [Verify inline-script behaviour of Next 16 Cache Components; Stage 2 spike].
- `'wasm-unsafe-eval'` is required for the WASM decoders. Decoders are served from `/decoders/` with long cache lifetimes ([drei useGLTF](https://drei.docs.pmnd.rs/loaders/gltf-use-gltf), accessed 2026-12-10, documents `setDecoderPath`).
- If bot protection is enabled, its origin is added **only** on `/auth/*` routes.
- Reporting goes to a first-party `/api/csp-report` endpoint with sampling.

### 9.3 Data minimisation, DPIA and LTBA hooks, no U2U

| Hook | Implementation |
|---|---|
| LTBA evidence | LTBA assessment, low-risk processing assessment and Code-conformant defaults record (ADR-015, #DL162); age-screen outcome records; aggregate child-signal metrics (share of sessions in school hours and holidays vs baseline; underage reports; removals), computed as daily aggregates without user-level profiles; LTBA review reminder in the admin dashboard |
| Underage removal | `/trust` contact route and Studio queue (`/studio/admin/accounts`) → `ops.remove_underage_account()` → **immediate** erasure (same steps as the purge job, no `pending_deletion` grace window, #DL165) + the Auth row deleted in the same transaction (ADR-016) → `ops.underage_account_removals` row (no identifiers) |
| DP complaints | `/privacy#complaint` form (also linked from `/profile?tab=data`) → `account.submit_dp_complaint()` → `account.data_subject_requests` (`complaint`, reference, `acknowledge_by` = +30 days) → admin triage in `/studio/admin/accounts`; overdue alerts from `ops.flag_overdue_dp_requests()` (DUAA s.103, #DL164) |
| DPIA | Data inventory (§10) maintained as a versioned file in the repo; any migration adding a column to `learning.*` or `account.*` needs a DPIA-impact label in the pull request (CI check on migration path plus PR template) [Proposal] |
| No U2U | No table, view or RPC returns one user's content to another user (ADR-011). Error reports go to editors only and are never displayed publicly. The corrections log shows editor-written text only |
| No ad SDKs | CSP plus a dependency deny-list (ad, analytics and session-replay SDKs) enforced in CI |
| Analytics | First-party, aggregate page and Web Vitals metrics in `ops.analytics_events` (no user ID, no IP; rotating session hash of a **random** session ID, never derived from user agent, headers or IP) [Decision on tool, §23]. Device storage relies on PECR Sch. A1 para. 5 only while: statistics-only purpose; processors only; privacy-notice disclosure; simple free opt-out honoured (`/privacy` toggle, Profile setting, Global Privacy Control) (#DL163) |

---

## 10. Privacy

### 10.1 Data inventory

This is the design. What the site holds today is in [docs/compliance/data-inventory.md](../docs/compliance/data-inventory.md).

| Data | Where | Purpose | Lawful-basis note (for DPIA) | Retention [Proposal] |
|---|---|---|---|---|
| Email address | `auth.users` | Sign-in | Contract | Until account deletion |
| Age-screen outcome, screen version, timestamp, terms version (no DOB) | `account.age_screen_records` | Adult-only service evidence (LTBA) | Legal obligation / legitimate interests (counsel) | Account lifetime; tombstone count only after deletion |
| Accessibility and privacy preferences; consent choices | `account.user_profiles`; `account.consent_records` | Accessibility (reduced motion, 2D default, text size) | Contract | Account lifetime |
| Attempts, answers (incl. confidence ratings), case responses, free-text reflections | `learning.*` | Learning and assessment | Contract | Account lifetime; free text exportable and deletable |
| Competency evidence, progress, badges, achievements, unlocks | `learning.*` | Progression | Contract | Account lifetime |
| Saved items, private notes | `learning.*` | Personal study aids (owner-only) | Contract | Account lifetime |
| Anonymous-session progress | `learning.*` (`account.users.is_anonymous_session`) | Interim progress before sign-up | Contract (pre-contract) | Purged after 30 days without conversion [Proposal] |
| Error reports | `editorial.error_reports` | Corrections | Legitimate interests | 24 months after closure (aligned to database_design §12, the single placeholder set, #DL118; counsel to confirm in the DPIA) |
| Security logs (IP, user agent) | Host, Supabase logs | Security | Legitimate interests | Platform defaults, max 90 days [Verify platform settings] |
| Aggregate analytics | `ops.analytics_events` (aggregates kept; raw rows short-lived) | Statistics to improve the service, LTBA signals | Legitimate interests (UK GDPR); device storage under PECR Sch. A1 para. 5 with opt-out (#DL163) | Aggregates only |
| Age-screen retry token | Browser (signed, 24 h) | Discourage immediate re-entry after an underage outcome | PECR Sch. A1 para. 4 or consent: **counsel to confirm** (#DL163) | 24 hours |
| Data-protection requests and complaints | `account.data_subject_requests` | Handling rights requests and DUAA s.103 complaints | Legal obligation | Complaint text and contact email redacted 24 months after closure [placeholder]; non-personal row 6 years |
| Staff identities and actions | `editorial` (`staff_roles`, `reviews`, `change_events`); Auth audit log | Accountability | Legitimate interests | Long-term (publication record) |

**Not collected:** name, avatar, bio, public username, location, contacts, device fingerprints, advertising IDs (IA Profile; #DL09).

### 10.2 Export and delete

- **Export**: a machine-readable JSON bundle of every `learning.*` and `account.*` row the user owns (incl. the age-screen outcome, preferences and consents), produced by `account.export_my_data()`. It is generated by `export-account`, delivered by a short-lived signed URL, and purged by cron.
- **Delete**: `account.delete_my_account()` sets `account.users.status = 'pending_deletion'` with a 14-day grace window that signing in cancels (#DL123, approved 2026-12-10, subject to counsel confirmation). When the window ends, the daily `ops.purge_pending_deletions()` cron job hard-deletes `account.users` (cascading every `learning.*` row) and `ops.purge_auth_users()` removes the Auth user (ADR-016); a non-personal `data_subject_requests` tombstone remains. Backups age out under the platform's backup retention, which the privacy notice must state [Verify Supabase backup retention on Pro].
- **Explicit erasure requests and underage accounts (#DL165).** The 14-day grace window applies only to self-service deletion (and is capped so it always completes within one month). An explicit erasure request (UK GDPR Art. 17, by form, email or post) is logged with `due_by` one month after receipt and completed by then; signing in does not cancel it. Accounts identified as underage are erased **immediately**, with no grace window (`ops.remove_underage_account()`).
- **Complaints (#DL164).** DUAA s.103 (DPA 2018 s.164A, in force 19 Jun 2026): an electronic complaint form at `/privacy#complaint`; acknowledgement of receipt within 30 days (immediately, with a reference); response without undue delay; every complaint logged in `account.data_subject_requests`. The privacy notice explains that a complainant can then go to the **Information Commission** (the ICO's successor from 30 Sep 2026, #DL167).
- **Analytics objection (#DL163).** A visible opt-out on `/privacy` for every visitor and in Profile settings for learners; honoured client-side (no events sent).
- Export, delete, erasure request and complaint are reachable from `/profile` (feature matrix "M") and covered by e2e tests.

---

## 11. Performance and mobile 3D budgets (to be measured in Stage 3)

### 11.1 Web performance budgets [Proposal]

| Metric (p75, mid-range Android, 4G) | Budget | Gate |
|---|---|---|
| LCP | ≤ 2.5 s | `apps/web/e2e/web-vitals.spec.ts` in CI (2026-12-18): phone viewport, 4× CPU, throttled network, 6 key routes; about 0.7–0.8 s. Lab check on a CI runner, not a reference device; RUM is OBS-04 |
| INP | ≤ 200 ms | RUM |
| CLS | ≤ 0.1 | Same test. It found the homepage at 0.57 (the mobile menu folded after hydration); fixed, now ≤ 0.01 |
| JS on non-3D routes (compressed) | ≤ 170 KB initial [Proposal, tune in Stage 2] | `tools/bundle-budget.mjs` in CI, limit 170 KB. Met: pages measure about 137–149 KB gzip (2026-12-19). The first version (2026-12-18) wrongly counted Next's `noModule` polyfills and reported 175–187 KB |
| 3D code | 0 KB until the user requests 3D (dynamic import on intent) | Same check: fails if three.js is in any page's initial scripts (none today) |

The Core Web Vitals thresholds above are the commonly published "good" thresholds ([web.dev Web Vitals](https://web.dev/articles/vitals), not fetched in Stage 1 [Verify]).

### 11.2 3D budgets: working hypotheses, not facts

| Item | Working assumption | Status |
|---|---|---|
| Triangles per hero model, LOD0 | about 50k–150k | **Unvalidated** (technical_feasibility.md (internal); brief §12) |
| Draw calls | fewer than about 100 | Unvalidated; R3F guidance is "no more than 1000 as the very maximum, and optimally a few hundred or less" ([R3F scaling performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance), accessed 2026-12-10) |
| Textures | 1k–2k, KTX2 (ETC1S colour, UASTC normals) | Unvalidated |
| DPR | start 1.5, adaptive 1–2 | Documented R3F pattern |
| Reference devices | Snapdragon 7-series Android; iPhone 12/13 | Stage 3 |

### 11.3 Techniques (viewer3d)

- **Render on demand**: `frameloop="demand"` with `invalidate()`. Animations request frames only while playing ([R3F scaling performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance)).
- **Adaptive quality**: `PerformanceMonitor` (incline/decline with flip-flop protection; `onFallback` switches to the 2D view and records an aggregate fallback metric); `AdaptiveDpr`; `regress()`.
- **LOD**: drei `<Detailed>` with LOD0–LOD2 from the pipeline. Nested Suspense loads low quality first.
- **SWARM instancing**: one `InstancedMesh` per unit type (shared geometry and material), so draw calls stay flat as unit count grows. Per-instance LOD uses instanced proxies at distance. Coordination animation (formation, area coverage, hand-off, graceful degradation) is precomputed deterministic key frames, interpolated on the CPU into instance matrices or in a vertex shader. There is no physics and no path planning. The unit count is capped by the measured device budget. Under reduced motion, the viewer shows a static key-frame sequence with text (D&N spec §7.2–7.3; #DL90).
- **Self-hosted decoders**: Draco, Meshopt and Basis transcoders served from `/decoders/` via `useGLTF.setDecoderPath()` and equivalents (no Google CDN), which also lets the PWA work offline (technical_feasibility.md (internal)).
- **2D fallback**: every 3D view has a 2D annotated equivalent. 2D is applied automatically when WebGL 2 is missing, the performance check fails or the user selects "2D by default".
- **Load on intent**: the profile shows a poster image plus a "View in 3D (≈ X MB)" control. The GLB is fetched only after the click, which saves egress and battery.
- **WebGPU**: not used in the MVP (ADR-007).

---

## 12. PWA and offline scope

| In scope (MVP, "S" installable PWA) | Out of scope (MVP) |
|---|---|
| Web app manifest; installable | Offline packs (feature matrix "C", premium) |
| Precache: app shell, offline fallback page, self-hosted decoders, fonts, label icons | Background sync of learner attempts (attempts require connectivity; the UI says so) |
| Runtime cache: published public pages and RSC payloads, stale-while-revalidate with a max age | Push notifications |
| Runtime cache: GLB/KTX2 on demand, cache-first (immutable, content-hashed names), with an LRU size cap per origin [Proposal: 150 MB, validate on iOS Safari] | Caching any authenticated response |
| — | Caching `/profile`, `/studio`, `/auth`, `/api/*` or any request with an `Authorization` header |

Serwist with Turbopack is unvalidated. Its getting-started guide is webpack-based, with a separate Turbopack guide ([Serwist](https://serwist.pages.dev/docs/next/getting-started), accessed 2026-12-10). The fallback is to build the service worker with the webpack path (ADR-014). Stage 3 must test offline decoders, GLB caching and storage limits.

---

## 13. Caching and rendering strategy

| Route group | Mode | Cache tags / invalidation | Session access |
|---|---|---|---|
| `/`, `/universe/**`, `/dreams-nightmares/**` (except challenge runtime), `/case-studies` (library), `/academy` catalogue pages, trust pages | **Static / cached** (`'use cache'` + `cacheTag`; Cache Components default in Next 16.4 `create-next-app`, per [Next.js 16.4](https://nextjs.org/blog/next-16-4), accessed 2026-12-10) | `entity:{id}`, `concept:{id}`, `article:{id}`, `case:{id}`, `path:{id}`, `catalogue`, `futures`, `observatory`; `revalidateTag` on publish | None inside cached scopes; personal bits are dynamic islands |
| `/observatory` | Cached | `observatory`, revalidated by cron | None |
| `/case-studies/[slug]` player, `/academy/quiz/[id]`, `/dreams-nightmares/concepts/[slug]/challenge` | Cached content shell + **dynamic** attempt island | Content by tag; attempt state never cached | Yes (island only) |
| `/profile/**`, `/auth/**` | **Dynamic**, `Cache-Control: private, no-store` | — | Yes |
| `/studio/**` | **Dynamic**, `noindex`, `no-store` | — | Yes (staff, aal2) |
| `/og/**` | Cached per content version | `concept:{id}` etc. | None |
| GLB / 2D media | Storage + CDN, `public, max-age=31536000, immutable` (content-hashed paths) | New hash per version | None |

A Stage 3 test (brief DoD "anonymous-session cache isolation tested") signs in two different users in parallel and asserts that no cached response contains another user's data.

---

## 14. Observability

| Signal | Source | Use |
|---|---|---|
| Server logs (built, OBS-01 first slice, 2026-12-19) | JSON lines on the Node process's stdout/stderr, kept by the host (Hostinger) with the app output. `server.js`: an `x-request-id` per request (a sane incoming one is kept) and one access line (method, path without query, status, ms; no IP, user agent or cookies; static assets skipped). `lib/ops/supabase-fetch.ts`: every failed Supabase call from the server clients, once (method, API path without query, status, API error code, ms, request ID; never messages or bodies). `instrumentation.ts` `onRequestError`: unexpected render, action and route errors with Next's digest. All through `lib/ops/log.ts`, which drops personal-looking fields and redacts emails, JWTs, bearer tokens, IPs, UUIDs and long tokens in text | Diagnose failures by request ID or error digest. **Open:** host log retention [Verify on Hostinger] and DPIA entry; no third-party exporter (would need SEC-08 allow-list and privacy notice) |
| Uptime and journeys (built, OBS-02, 2026-12-19) | `GET /health` → `{status, database: ok / unreachable / not_configured, commit, checkedAt}`, 503 when the database cannot be read, one probe per 30 s; `live-site.yml` every 6 hours checks it plus public routes, the sign-in form and signed-out redirects | Outage and broken-journey detection; a failed run notifies through GitHub. Production quiz submit not probed (would need a standing test account) |
| Server traces | Next.js `instrumentation.ts` (OpenTelemetry) → exporter [Decision on backend, §23]; Edge Function logs; Postgres logs | Latency, errors; PII scrubbing at source (no emails or tokens in logs) |
| Front-end errors | First-party error endpoint or EU-hosted vendor with PII scrubbing [Decision] | Crash and regression detection |
| RUM | First-party Web Vitals beacon (aggregate) | §11 budgets |
| 3D telemetry | Aggregate counters: 3D opened, 2D fallback triggered, PerformanceMonitor decline, decode time buckets, by coarse device class (no fingerprinting) | Validate device budgets after launch |
| Jobs | `cron.job_run_details`; queue depth; worker success/failure; budget spent; gap records created; quote-verification rejection rate | Research Engine health; coverage dashboard |
| Editorial | Items per state; time in review; overdue re-verifications; open conflicts | Editorial capacity (C56) |
| Cost | Storage egress, MAU, Edge Function invocations, branch hours; alerts at 50/80/100% of plan quotas | C39 |
| Security | Auth failures, rate-limit hits, CSP reports, role changes, staff sign-ins | Incident detection |

**Initial SLOs [Proposal]:** public pages 99.5% monthly availability; attempt scoring p95 under 1.5 s; no publication left un-revalidated for more than 10 minutes.

---

## 15. Environments

| Environment | Web | Database | Data | Access | Notes |
|---|---|---|---|---|---|
| **local** | `next dev` | Supabase CLI local stack (Docker) | Synthetic seed | Developer | Edge Functions served locally |
| **preview** | Per-PR preview deployment | **Supabase Branching** (schema from migrations plus seed; no production data or storage) ([Supabase Branching](https://supabase.com/docs/guides/deployment/branching), accessed 2026-12-10) | Synthetic seed | Team (preview protection) | USD 0.01344 per branch-hour on Pro ([Supabase pricing](https://supabase.com/pricing)); auto-pause and close on merge |
| **staging** | Persistent deployment from `main` | Separate Supabase project | Synthetic and editorial test content; **never production learner data** | Team + external reviewers' exported packets | Release candidates, DAST, device lab, Lighthouse |
| **production** | Manual promotion | Supabase Pro project, UK/EU region [Decision] | Live | Public | Migrations run before deploy (expand/contract) |

Published *content* may be copied from production to staging for editorial rehearsal, through a scripted export of `content.*` published rows only.

---

## 16. CI/CD pipeline

```mermaid
flowchart LR
  PR["Pull request"] --> S1["Static: lint (ESLint + import boundaries),<br/>typecheck (tsc strict), format"]
  S1 --> S2["Unit: vitest<br/>scoring + case-engine (incl. property-based determinism tests),<br/>content-schema, ui"]
  S2 --> S3["DB: supabase start → migrations apply → pgTAP<br/>RLS policy matrix, constraints, publish-function rules,<br/>schema-lint (forbidden columns), migration lint"]
  S3 --> S4["Build: next build; bundle-size check;<br/>SW build (Serwist)"]
  S4 --> S5["Preview deploy + Supabase branch"]
  S5 --> S6["e2e: Playwright journeys<br/>+ axe-core on every visited page"]
  S6 --> S7["Lighthouse CI budgets (key routes)"]
  S1 --> SC["Scans: OSV/pnpm audit, licence allow-list,<br/>secret scan, SBOM, ad/analytics SDK deny-list"]
  S1 --> AS["Asset checks (if assets changed):<br/>licence register complete, policy gate, glTF validation, budget report"]
  S7 --> M["Merge to main"]
  SC --> M
  AS --> M
  M --> ST["Deploy staging: migrations → functions → web<br/>smoke e2e, ZAP baseline"]
  ST --> APP{"Manual approval<br/>(protected environment)"}
  APP --> PRD["Production: migrations (expand) → Edge Functions → web<br/>smoke tests → contract step in a later release"]
```

| Check | Blocks merge? | Notes |
|---|---|---|
| ESLint (+ import-boundary rules, no `cookies()` in `'use cache'`), Prettier, `tsc --noEmit` strict | Yes | — |
| Unit tests with coverage threshold for `scoring` and `case-engine` (≥ 95% lines [Proposal]) | Yes | Golden-file tests per `scoring_rule_version` |
| RLS policy tests (pgTAP) | Yes | Role × table × operation matrix, including no cross-user reads and no client score writes |
| Migration checks | Yes | Apply from zero; forward-only; destructive statements need a `-- approved-destructive` marker and a reviewer; drift check (`supabase db diff` empty after apply) [Verify CLI flags] |
| Schema lint | Yes | Forbids columns matching threat/danger/risk-score/rank-of-danger patterns; requires RLS enabled on every table; requires published `public` views to be owned by `pub_view_owner` and `my_*` views to use `security_invoker` |
| e2e (Playwright) | Yes | Journeys in §17 |
| Accessibility (axe-core) | Yes for serious/critical violations | Manual screen-reader passes per release (§18) |
| Lighthouse CI budgets | Yes (performance ≥ agreed score; accessibility 100 on key routes [Proposal]) | — |
| Dependency vulnerabilities (OSV) | Yes for high/critical with a fix available | Renovate PRs |
| Licence scanning | Yes | Allow: MIT, Apache-2.0, BSD-2/3-Clause, ISC, 0BSD, CC0-1.0 (assets reviewed separately). Copyleft for client bundles needs architect approval [Decision] |
| Asset licence register and policy gates | Yes | §7.5 |
| Secret scanning | Yes | Push protection on |

---

## 17. Testing strategy

| Layer | Tooling | What it proves |
|---|---|---|
| Pure logic | vitest + property-based tests (fast-check [Proposal]) | Scoring is deterministic, versioned and non-compensatory; roll-up of six dimensions into five; R7 caps (fear-only/benefit-only) fire as specified; case graphs terminate, every option has a consequence, every stage maps to rubric criteria; seeded item draws are reproducible |
| Schemas and contracts | zod round-trip tests against generated DB types | API payloads match the DB |
| Database | pgTAP | RLS matrix; publish refuses without the required approvals; second approver ≠ author or first approver; `sensitive_system_no_3d` blocks 3D linking; untiered or unsourced concept elements block publish; claim without a verified quote blocks publish; staging isolation for `research_service` |
| Edge Functions | Deno tests against local Supabase | `score-attempt` idempotency; tamper tests (client-supplied scores ignored); export completeness; delete completeness |
| Research Engine | Fixture snapshots (recorded HTML/text), quote-verification tests, injection-text fixtures, defence-filter fixtures | No claim without a matching span; class assigned by rule; gaps recorded on budget exhaustion |
| e2e | Playwright | Age screen (adult and underage paths, no cut-off hint); sign-in; quiz submission → evidence on Profile; case attempt with step log; D&N challenge stages; Studio: draft → review → second approval → publish → public page updated; non-sensitive publish by one editor; sensitive publish blocked without a senior editor; fiction label present on concept page, viewer frame, OG image; `/future-robotics` redirect; export and delete; anonymous-to-cached isolation |
| Visual | Playwright screenshots for label components and OG images | Labels cannot regress silently |
| Accessibility | axe-core in e2e; manual NVDA/VoiceOver passes on viewer, graph and case player | WCAG 2.2 AA (§18) |
| Performance | Lighthouse CI; Stage 3 device lab | §11 budgets |
| Security | ZAP baseline; dependency and secret scans; periodic external penetration test before launch [Proposal] | ASVS L2 evidence |
| Content safety | Schema lint; seeded "bad content" fixtures that must fail checks | §19 |

---

## 18. Accessibility architecture (WCAG 2.2 AA, plus SC 2.3.3)

| Concern | Architectural answer |
|---|---|
| Single source of a11y primitives | `packages/ui` provides accessible components (focus rings, skip links, 24 × 24 px minimum target token, never-colour-only label chips with text and icon) ([design_system.md](design_system.md)) |
| Preferences | `user_profiles` stores reduced motion, 2D default and text size. A **user setting overrides the OS** in both directions (IA rule 4). For anonymous visitors, preferences live in `localStorage` only |
| 3D viewer | On-screen, keyboard-operable buttons for rotate, zoom, reset, preset views and joint/hotspot select (SC 2.5.7); targets ≥ 24 px (SC 2.5.8); a canvas text alternative; an **HTML hotspot list mirroring every 3D hotspot**; no information only in the canvas; animation controls (play, pause, step, scrub); reduced motion turns off auto-rotate and idle animation and turns animations into key-frame sequences |
| Graphs | Connections always has a list/tree view; precomputed layout; keyboard navigation of nodes |
| Case studies | Step log, pause and step, no default timers, content notes with a skip route (C57) |
| Authentication | No cognitive tests (SC 3.3.8); OTP fields accept paste |
| Motion | `prefers-reduced-motion` respected (WCAG techniques C39 and SCR40, [W3C Understanding 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), accessed 2026-12-10) |
| Verification | axe in CI; manual audits each release; a conformance report before institutional sale (#DL43) |

---

## 19. Content-safety enforcement in code

### 19.1 Layers

| Rule | DB (constraint / trigger / function) | RLS / views | Render layer | CI / build | Editorial |
|---|---|---|---|---|---|
| Only human-approved content is public | `publish_entity()` checks approvals; versions immutable | Views expose `published` only | — | pgTAP | Review state machine |
| Second approver for sensitive content | Distinct-approver CHECK + `publish_entity()` logic; `second_approval_required` set automatically for defence, security, medical, Nightmare, real-incident case, every concept | — | Studio hides "Publish" until satisfied (convenience only) | pgTAP | Policy review, uplift test logged |
| `sensitive_system_no_3d` | Trigger refuses linking `assets_3d` to a flagged entity; view returns no 3D asset for flagged entities | View | "View in 3D" control **not rendered** plus the policy line (IA) | Asset pipeline gate | Second approver |
| Fiction label non-removable | `fiction_label` is a **system constant** (DB function / generated column), with no per-concept override (D&N spec §3.1) | Concept views always return it | `ConceptLayout` renders `FictionLabel` unconditionally (no prop to hide it); viewer frame and in-canvas watermark; OG generator burns labels into pixels; print view repeats them | Lint: every route under `/dreams-nightmares/concepts/**` must use `ConceptLayout`; visual tests | Policy review |
| AI-image label | `concept_assets.ai_generated` requires non-null visible label text and a provenance log (CHECK) | — | `Media2D` renders the label at first exposure | Asset checks | Asset review |
| Untiered / unsourced elements block publication | `concept_elements`: tier NOT NULL; non-fictional ⇒ claim/source reference NOT NULL; HE ⇒ `extrapolated_from` non-empty; hotspot ⇒ element exists | — | Tier chip on every element | pgTAP fixtures | Snippet-only foundations re-verified before publish (C51) |
| Claims need verified quotes | `publish_entity()` refuses any claim lacking a `claim_references` row with `quote_verified = true` | Views show preferred, published only | "n.p.d." for missing attributes | pgTAP | Review packet |
| No threat or danger scores | — | — | No sort by danger or autonomy; sorting only on factual fields | Schema lint forbids such columns | — |
| Concepts never mixed with real robots | Separate tables (`speculative_concepts` vs `entities`) | Catalogue search view excludes concepts | Labelled "Speculative concepts (fictional)" group in site search | e2e | — |
| Military entries: no gamification | Trigger refuses linking questions or evidence criteria that award consumption points to `policy_level_only` entities [Proposal] | — | No points UI | pgTAP | Second approver, external review of first military entry |
| No viewing credit | `score-attempt` has no "viewed" event type; no evidence type for reading | — | — | Unit tests | — |
| 3D prohibitions for concepts | `concept_animations.animation_type` limited to `configuration_change`, `illustrative_locomotion`, `sensor_field` (+ SWARM `illustrative_coordination`); policy-check reference NOT NULL | — | NIGHTMARE view switches annotations only and never swaps the model (D&N spec §7.2) | Asset checklist | Likeness and resemblance review |

### 19.2 Blocking checks run on submit (`transition_status` → `automated_checks`) and re-run by `publish_entity()`

- **Claim:** no verified quote.
- **Evidence profile:** any of the 11 attributes missing ("not publicly documented" counts as present); maturity label missing; non-affiliation disclaimer missing.
- **D&N article:** missing futures class, valence or maturity labels; missing signals-today links; Nightmare without a mitigations box with actors; Dream without stated constraints.
- **Speculative concept:** untiered element; unsourced non-fictional element; HE element without `extrapolated_from`; hotspot without an element; missing perspective; NIGHTMARE perspective without safeguards; asset without provenance, AI flag or visible label; asset failing the prohibitions or resemblance check; missing creation approval.
- **Case study:** option without a consequence; stage not mapped to rubric criteria; case graph fails engine validation.
- **3D asset:** incomplete licence record; linked to a `sensitive_system_no_3d` entity; budget report missing.

---

## 20. Scalability and cost

| Topic | Position |
|---|---|
| Supabase tier | **Pro** at launch. Free is ruled out because projects pause after one week of inactivity. Pro: 8 GB disk, 100 GB storage, 100k MAU, **250 GB egress then USD 0.09/GB**, 2M Edge Function invocations, USD 10 compute credits ([Supabase pricing](https://supabase.com/pricing), accessed 2026-12-10) |
| Read load | Mostly served from the edge cache; Postgres load is dominated by Studio work, attempt writes and cron jobs |
| Write load | Attempt scoring is O(items) per submission; idempotent; indexes on `(user_id, created_at)` |
| GLB egress (illustrative arithmetic, not a forecast) | At an average of 5 MB per GLB view, 50,000 3D views consume the full 250 GB quota; each further 10,000 views costs about USD 4.50. Mitigations: load on intent, Meshopt/KTX2, immutable content-hashed caching (browser + SW + CDN), a CDN in front of Storage [Decision], alerts at 50/80/100% |
| Research Engine | Cost is driven by LLM tokens and crawl volume. Per-topic budgets and gap records bound it (research_engine_design.md (internal)) |
| Branching | USD 0.01344 per branch-hour; auto-close branches on merge |
| Scale-out path | Compute add-on upgrade; read replica for Studio analytics if needed; move the research runtime fully off-platform if Edge limits bind |

Host pricing was not researched in Stage 0 [Verify].

---

## 21. Traceability: brief requirements → components

| Requirement (brief §, DL) | Components | Verified by |
|---|---|---|
| Evidence profile, 11 attributes, never summed (§7; #DL18) | `catalogue`, `evidence`; `EvidenceProfile`; `autonomy_assessments`, `claims`, `profile_editorial_sections` | Blocking check; schema lint; e2e |
| Maturity labels on robot and claim (§8; #DL19) | `maturity_labels`; `MaturityLabel` component | DB NOT NULL; e2e |
| Claim provenance, verified quote, human approval (§11; #DL37) | ADR-006; `claims`, `claim_references`, `source_snapshots`, `publish_entity()` | pgTAP; DoD audit query |
| Re-verification schedule (#DL20) | Research Engine change detection; cron enqueue; `last_verified_at` | Observatory coverage; job metrics |
| Research Engine separate, no auto-publish (§11.1) | ADR-005; `staging` schema; `research_service` role | pgTAP isolation tests |
| Observatory: evidence change, not threat (§11.3; C28) | `observatory`; snapshot function; fixed caption | e2e; content review |
| Civilian-only 3D with licence record (§12; #DL40) | ADR-008; asset pipeline; `asset_licences`; DB trigger | CI asset gates; pgTAP |
| Military/security text and 2D only (§13; #DL28) | `content_policy_flags.sensitive_system_no_3d`; viewer omission | pgTAP; e2e |
| D&N labels and rules 1–8 (§9; #DL26, #DL27) | `futures`; blocking checks; second approver | pgTAP; Studio e2e |
| Speculative concepts as a separate type (#DL75) | `speculative_concepts`; catalogue view exclusion | e2e search tests |
| Persistent fiction label (#DL76) | ADR-012; `ConceptLayout`, viewer watermark, OG generator | Visual tests; lint |
| Five tiers per element (#DL77) | `concept_elements`, `classification_tiers`; `TierChip` | DB constraints; pgTAP |
| Concept 3D prohibitions; DRAGONFLY and SWARM 3D (#DL78, #DL90) | viewer3d (annotation switch, instancing); asset provenance; animation type constraint | Asset review; Stage 3 tests |
| AI imagery labels and C2PA (#DL79) | `concept_assets`; pipeline signing; `Media2D` | Asset checks; visual tests |
| One case engine; 7-stage D&N template (#DL81) | ADR-009; `case-engine`; `stage_type` | Unit and e2e |
| Six dimensions roll up to five (#DL80) | `scoring`; `challenge_dimensions` | Unit/golden tests |
| Five competencies 25/20/20/20/15, gated, server-side (§10.2; #DL31) | ADR-010; `scoring`; `score-attempt`; RLS | Unit; pgTAP |
| Ranks "Level n · Name"; mastery gating (§10.3; #DL32, #DL33) | `progression_levels`; `scoring` | Unit; e2e |
| Badges Option B; special achievements separate (#DL34, #DL82, #DL88) | `badges`, `achievement_types`, `special_achievements` | Unit; e2e |
| Lenses unlock; core evidence never locked (#DL35) | `learning_lenses`, `user_unlocks`; render rule | e2e |
| No leaderboards, U2U, AI chat (#DL09, #DL10, #DL12) | ADR-011; no tables; CSP; RLS tests | pgTAP; dependency deny-list |
| Adults only; DOB screen; LTBA; child signals (§5.1; #DL08) | ADR-015; `users` age-screen record; aggregates; removal flow | e2e; DPIA |
| Data export and delete (feature matrix M) | `export-account`, `account.delete_my_account()`, `ops.purge_auth_users()` | e2e |
| WCAG 2.2 AA incl. 3D and graphs (#DL43) | §18; `ui`, `viewer3d` | axe; manual audits |
| Anonymous-session cache isolation (DoD; C38) | §13 rendering split | e2e isolation test |
| Installable PWA (feature matrix S) | ADR-014; Serwist | Stage 3 test |
| Accountability pages and corrections log (#DL38) | `trust`; `corrections` | e2e |
| Stack (§14; #DL44) | ADR-002, ADR-003, ADR-007 | — |
| `/future-robotics` alias (#DL87) | Redirect in `next.config` / route | e2e |

---

## 22. Inconsistencies found in inputs and how this design resolves them

| # | Inconsistency | Where | Resolution in this document |
|---|---|---|---|
| I1 | Staff roles differ: IA lists researcher, editor, reviewer, second approver, learning designer, admin; conventions list `editor`, `senior_editor`, `admin` | IA "Staff areas"; `_conventions.md` | [Stage 1 reconciliation — proposed] Three DB roles + capability flags (database_design.md §4 names); second approver = `senior_editor` independent of author and first approver; no override (§8.3) |
| I2 | Anonymous sign-in "allowed" (brief §14; IA; under18 B11) vs the 18+ screen as the entry layer, and B1's note that gates must not give access before age assurance | Brief §14; IA; under18 B1/B11 | [Stage 1 reconciliation — proposed] Public reading needs no session; the age screen precedes any session incl. anonymous; staff pass it too; DOB never stored (ADR-015; database_design.md D11) |
| I3 | Case template value: `dnn_challenge` (IIA) vs `dn_seven_stage` (D&N spec §8.1) | IIA; D&N spec | `dn_seven_stage` everywhere; IIA patched with a changelog line (Stage 1 reconciliation) |
| I4 | Table names: research-engine design uses singular names (`claim`, `source`, `activity`); technical feasibility uses `capability`/`capability_edge`; brief §14 uses `asset_3d`, `extraction_activity`, `futures_piece` | research_engine_design; technical_feasibility; brief §14 | IIA names used throughout (`claims`, `capability_nodes`, `capability_edges`, `assets_3d`, `activities`, `futures_articles`) per #DL17 |
| I5 | D&N spec proposes tables not in the IIA list (`concept_safeguards`, `concept_foundation_links`, `concept_panels`, `concept_hotspots`, `concept_animations`, `asset_provenance_log`) and a `badge_category` value, while the IIA has `concept_assets` and `achievement_types` | D&N spec §3.2, §9; IIA 2.2 table | Resolved in database_design.md §19 X4/X14: folded into IIA tables; only `concept_panels` added; achievements in separate tables |
| I6 | `concept_3d_restricted` flag (D&N spec) is absent from the IIA's `content_policy_flags` additions (`fictional_concept`, `ai_generated_media`) | D&N spec §3.1; IIA | Flag value per database_design.md |
| I7 | Futures mitigations: IIA links `concept_perspectives` to `futures_mitigations`; the D&N spec introduces `concept_safeguards` | IIA; D&N spec | `futures_mitigations` reused (database_design.md §19 X4) |
| I8 | Case stage counts: IA says 2–5 stages; brief says 3–6 decision points; the D&N template has 7 stages (4 decision points) | IA; brief §10.1; D&N spec §8.1 | [Stage 1 reconciliation — proposed] Brief §10.1 governs: standard cases 3–6 decision points; D&N template 7 stages / 4 decision points; IA "2–5 stages" superseded and patched |
| I9 | Second-approver scope: research engine says "defence, medical, security"; brief §11.2(6) adds Nightmares and real-incident cases; D&N spec adds every concept | research_engine_design stage 10; brief; D&N spec | Union applied (§19.1) |
| I10 | Decision-log title says "revision 2.3" while the brief is v2.4 and DL87 is described as resolved in v2.4 | decision_log.md header | Fixed: header now says revision 2.4 (Stage 1 reconciliation) |
| I11 | technical_feasibility still says "a product that may serve minors" when justifying self-hosted decoders | technical_feasibility | No design impact (self-hosting is kept for offline use and privacy) |
| I12 | Monorepo layout in conventions has no home for build-time tools (asset pipeline, schema lint) | `_conventions.md` | `tools/` added to `_conventions.md` (Stage 1 reconciliation) |
| I14 | Schema, table and role names diverged from database_design.md (`api`, `learner`, `audit` schemas; `scoring_writer`, `account_admin`, `migration_owner`) | This document (earlier draft) | Aligned to database_design.md (Stage 1 reconciliation): see §6.1–§6.2 and the audit mapping |
| I13 | Edge Function limits and pg_net/pgmq availability unverified, yet designs rely on Edge workers and queues | technical_feasibility; research_engine_design | External runner for heavy jobs; table-queue fallback; **[Verify]** items in §23 |

---

## 23. Decisions requiring approval

> **Approved 2026-12-10 (revision 2.5).** The client accepted every recommendation in this section ("Accept recommendations"). Each item is consolidated in [README.md](README.md) §3 and recorded in decision_log.md (internal) as #DL(90 + n) for README decision n.

| # | Decision | Recommendation | ADR |
|---|---|---|---|
| A1 | Monorepo tooling: pnpm workspaces + Turborepo task runner | Approve; add `tools/` for asset pipeline and schema lint | ADR-001 |
| A2 | Single Next.js app hosting public, learner and `/studio`, vs a separate Studio app | Single app, with Studio guarded by role + MFA + noindex; revisit if the attack surface or bundle size grows | ADR-002 |
| A3 | Hosting provider and region (Vercel-style vs equivalent) and Supabase region | UK/EU region for both; confirm with DPIA | ADR-003 |
| A4 | Schema separation per database_design.md (`public` views/RPC only, `account`, `content`, `learning`, `editorial`, `staging`, `ops`, `util`); `anon` sees only `public` | Approve (= database_design D2, D3) | ADR-004 |
| A5 | Per-runtime Postgres roles (`scoring_service`, `research_service`, `pub_view_owner`, `ops_job`) instead of the Supabase service-role key at runtime | Approve; verify pooled-connection support from Edge Functions in Stage 2 | ADR-004, ADR-005, ADR-010 |
| A6 | Research Engine heavy-job runtime: external scheduled runner (e.g. GitHub Actions or a small container) vs Edge Functions only | External runner for crawls and LLM extraction; Edge Functions for light jobs | ADR-005 |
| A7 | Scoring runs in an Edge Function (Deno) importing `packages/scoring` | Approve; verify Deno bundling of workspace TS packages in Stage 2 | ADR-010 |
| A8 | Age screen before any session (incl. anonymous) and for staff; no DOB stored; outcome only | Approve, subject to counsel review of the LTBA approach (#DL61). *Revision 2.6 (#DL162): one layer and a record, backed by LTBA, low-risk assessment and Code-conformant defaults for all users; counsel question 1* | ADR-015 |
| A9 | Bot protection on sign-up (invisible hCaptcha/Turnstile) vs none at launch (rate limits only) | Start with rate limits only; enable invisible CAPTCHA if abuse appears (avoids a third-party origin) | ADR-015 |
| A10 | Learner sign-in by email OTP / magic link only (no passwords) | Approve | ADR-015 |
| A11 | External reviewers: exported packets vs Studio accounts | Exported, watermarked packets in the MVP | — |
| A12 | CDN in front of Supabase Storage for GLBs | Approve if Stage 3 egress modelling confirms; set alerts regardless | ADR-008 |
| A13 | First-party, cookieless analytics and error tooling (vendor choice) | Self-hosted or EU-hosted with PII scrubbing; no third-party SDKs in the browser. *Revision 2.6 (#DL163): PECR Sch. A1 para. 5 conditions, opt-out, no device-property fingerprinting; the vendor must act as a processor and must not hash UA/IP* | — |
| A14 | Licence policy for code dependencies (allow-list; copyleft needs approval) | Approve | — |
| A15 | Retention periods in §10.1 (anonymous data 30 days; error reports 24 months after closure, per database_design §12 (#DL118); logs ≤ 90 days) | Approve as defaults for the DPIA | — |
| A16 | PWA scope: installable + published-page and GLB caching; offline packs deferred | Approve | ADR-014 |
| A17 | Graph renderer: sigma.js (WebGL) vs react-force-graph-2d (canvas) | Decide after the Stage 3 phone benchmark; precomputed layouts either way | ADR-013 |
| A18 | 3D stays on R3F v9 + WebGL; WebGPU and R3F v10 re-evaluated after Stage 3 | Approve | ADR-007 |
| A19 | Staff MFA mandatory; Studio sessions shorter | Approve | ADR-004 |
| A20 | Resolution of input inconsistencies I1–I14 as described in §22 | Approve (Stage 1 reconciliation applied) | — |

---

## References

All URLs accessed 2026-12-10 unless marked "not fetched in Stage 1".

1. Next.js 16 — <https://nextjs.org/blog/next-16> (via technical_feasibility.md)
2. Next.js 16.4 — <https://nextjs.org/blog/next-16-4> (via technical_feasibility.md)
3. R3F releases — <https://github.com/pmndrs/react-three-fiber/releases> (via technical_feasibility.md)
4. R3F scaling performance — <https://r3f.docs.pmnd.rs/advanced/scaling-performance> (via technical_feasibility.md)
5. drei useGLTF — <https://drei.docs.pmnd.rs/loaders/gltf-use-gltf> (via technical_feasibility.md)
6. glTF Transform CLI v4.5.0 — <https://gltf-transform.dev/cli> (via technical_feasibility.md)
7. Supabase pricing — <https://supabase.com/pricing> (via technical_feasibility.md)
8. Supabase anonymous sign-ins — <https://supabase.com/docs/guides/auth/auth-anonymous> (via technical_feasibility.md)
9. Supabase Cron — <https://supabase.com/docs/guides/cron> (via technical_feasibility.md)
10. Supabase Branching — <https://supabase.com/docs/guides/deployment/branching> (via technical_feasibility.md)
11. Supabase extensions — <https://supabase.com/docs/guides/database/extensions> (via research_engine_design.md)
12. Serwist getting started — <https://serwist.pages.dev/docs/next/getting-started> (via technical_feasibility.md)
13. W3C, What's new in WCAG 2.2 — <https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/> (via technical_feasibility.md)
14. W3C Understanding 2.3.3 — <https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html> (via technical_feasibility.md)
15. MuJoCo Menagerie — <https://github.com/google-deepmind/mujoco_menagerie> (via technical_feasibility.md)
16. Wikidata Help:Ranking — <https://www.wikidata.org/wiki/Help:Ranking> (via research_engine_design.md)
17. W3C PROV-O — <https://www.w3.org/TR/prov-o/> (via research_engine_design.md)
18. OWASP ASVS project — <https://owasp.org/www-project-application-security-verification-standard/> (not fetched in Stage 1; version to verify)
19. web.dev Web Vitals — <https://web.dev/articles/vitals> (not fetched in Stage 1; thresholds to verify)
20. ICO, Likely to be accessed by children — <https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/likely-to-be-accessed-by-children/> (via under18_requirements.md)
