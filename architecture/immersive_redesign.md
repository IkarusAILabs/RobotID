# Immersive redesign: assessment, direction and roadmap

**Date:** 2026-12-16 · **Status:** Proposal; visual, Universe and 3D increments done, learning Phase 4 increments 1, 3 and 5 built (tracked in section 5)
**Related:** [design_system.md](design_system.md) · [screen_map.md](screen_map.md) · ADR-007, ADR-008, ADR-010, ADR-011, ADR-012

> **Status note (2026-12-24).** Section 1 describes the starting point, not today. Since then: 24 profiles are
> published; robots are placed in categories and body forms by editors; the licence-gated model pipeline, Studio
> licence records and profile viewer exist, with no licensed model published yet; and assessed checks, scored case
> studies and the Observatory are live. Current status is in [product_backlog.md](product_backlog.md) §11.0a.

This document records the brief to turn the product into an immersive, exploratory and
progression-based learning experience. It covers what exists today, the proposed visual
direction, the revised information architecture, which routes and components change, and the
roadmap. Where the brief and a binding rule in the design system disagree, the binding rule wins
and the conflict is listed in §2.4.

---

## 1. Current-state assessment

### 1.1 Architecture (kept as is)

| Layer | Today | Verdict |
|---|---|---|
| App | Next.js 16 App Router, React 19.3, TypeScript strict, Tailwind 4, pnpm workspaces | Keep |
| Data | Supabase: RLS on every table, workflow functions, immutable `editorial.profile_versions`, `public.evidence_profiles` view | Keep, no schema change in this increment |
| Evidence model | Claim-level provenance (ADR-006): evidence class, verbatim quote, fetch mode, last verified, second-editor review | Keep, and render it more visibly |
| Editorial Studio | `/studio/*`, MFA, four-eyes review, policy review | No change |
| Learning | `packages/case-engine`, `packages/scoring` (pure, tested); readiness content in `apps/web/lib/readiness`; ranks and competencies in `packages/content-schema` | Keep; reuse the rank table |
| Accounts | Age screen, email codes, privacy controls | No change |
| Quality | Vitest, Playwright + axe, pgTAP, schema lint, licence allow-list, CSP without third-party origins | Keep; extend the route lists |

### 1.2 Design system

- Tokens in `packages/ui/src/tokens.css`, mapped to Tailwind in `theme.css`. Light theme is the
  default; an approved dark theme exists with computed contrast ratios.
- Components: app shell, label chips (maturity, evidence class, tier), fiction banner, content
  note, last-verified stamp, error summary.
- The visual result is a clean but document-like site: white cards, one accent, no imagery, no
  3D. It reads as trustworthy but not as a place you want to explore.

### 1.3 Routes (before)

`/` · `/universe` · `/universe/[slug]` · `/ready` · `/ready/work` · `/ready/work/path/[lesson]` ·
`/ready/cases/[slug]` · `/ready/demo-or-deployment` · `/ready/members/*` · `/auth/*` · `/profile` ·
`/studio/*` · trust pages (`/about`, `/methods`, `/privacy`, `/content-policy`, `/corrections`,
`/accessibility`, `/licences`, `/terms`).

### 1.4 3D

- ADR-007 is built: `packages/viewer3d` (React Three Fiber v9 on WebGL 2) drives the `/explore`
  explorer with original procedural models. ADR-008's licence-gated GLB pipeline
  (`tools/asset-pipeline`) is not built, and there is no GLB asset in the repo.
- `content.assets_3d` and `content.asset_licences` exist in the database, with the
  `sensitive_system_no_3d` trigger, but **no public view exposes 3D assets**, so no real robot can
  show a model yet.

### 1.5 Content reality

- The live site has **no published robot profiles yet** (the first are in editorial review). Every
  surface that lists robots must look good empty and must never fill the gap with invented robots.
- Robot categories (humanoid, drone, …) do not exist in the data model. Entities have `kind`
  (robot, model, organisation, …) and claims may carry a kind-of-work tag
  (`qualifiers_json.task_group`, #DL170).
- The `learning.*` schema and the `score-attempt` Edge Function are live (Phase 4 increments 1, 3
  and 5): practice and assessed checks are scored server-side as `scoring_service`, and confirmed
  levels, ranks, badges and lens unlocks are written in the same transaction. What is missing is
  **content**: the real held-out item banks (EP-21) have not been written or reviewed yet, and pass
  marks, rank thresholds and badge criteria are placeholders pending calibration.
- Dreams & Nightmares has policy (ADR-012), tokens (valence, fiction frame) and components
  (`FictionBanner`), but no concept tables and no approved scenarios.

### 1.6 Gaps the brief depends on

| Brief asks for | Blocker | Handled in this increment by |
|---|---|---|
| 3D previews of real robots | No licensed GLBs, no public asset view | 2D media region on every profile, with the reason stated; an original illustrative model for the explorer |
| Category collections | No category field | An editorial category guide; placement derived from reviewed kind-of-work tags; form-factor categories wait for a field |
| Achievements and progression | Real item banks (EP-21) and calibration are still open | Server-side levels, ranks and badges on `/journey` and `/academy`, with placeholder thresholds until the banks are written and calibrated; no client-side scores |
| D&N scenarios | No approved concept content | A labelled hub that explains the zone and its rules; no unreviewed scenarios |

---

## 2. Visual direction: "the observatory at night"

### 2.1 Idea

A research facility after dark: deep navy space, graphite surfaces, precise annotation, a single
cool working light and warm amber where people and decisions appear. Premium and cinematic
through **lighting, depth and type scale**, not through HUD graphics. It is the design system's
"observatory and field-station" reference, turned up.

### 2.2 Palette (evolved dark tokens, now the default theme)

| Role | Token | Value | Note |
|---|---|---|---|
| Space | `--ds-bg-canvas` | `#0a101c` | Deep navy (was `#0f131a`) |
| Surface | `--ds-bg-surface` | `#111a2a` | Graphite navy |
| Raised | `--ds-bg-raised` | `#172238` | Cards and panels |
| Glass | `--ds-glass-bg` | `rgb(17 26 42 / 0.72)` + blur | Overlays on imagery only; text contrast is computed against the solid fallback |
| Working light | `--ds-accent-default` | `#7fb0ee` | Unchanged, AA on all surfaces |
| Teal (evidence, verified, "real") | `--ds-teal` | `#5fd0c2` | Meaning: evidence and the real world |
| Amber (people, decisions, readiness) | `--ds-amber` | `#f2c77a` | Also the dawn valence colour |
| Dusk | `--ds-dusk` | `#aeb6f0` | Nightmare valence colour (indigo, never red) |

Light theme tokens stay in the file and still apply with `data-theme="light"`; the site now sets
`data-theme="dark"` by default because the immersive direction is built for it. A theme switch is
a follow-up (§5).

### 2.3 Type and layout

- Display sizes up to `clamp(2.75rem, 7vw, 6rem)`, tight tracking, uppercase only for the hero
  headline and eyebrows. Body stays 16–18 px at 1.6 line height.
- Full-bleed sections (`.ds-bleed`) inside the existing 1200 px shell, so no route had to change
  its layout contract.
- Glass panels are used only over imagery or 3D; reading content sits on solid surfaces.

### 2.4 Where the brief meets binding rules

| Brief | Binding rule | Resolution |
|---|---|---|
| "RPG-inspired progression" | P4: no points, streaks, XP, confetti; ranks shown as "Level n · Name" | Progression is shown as missions and criteria, never XP or percentages |
| Stages Explorer → Readiness Specialist | `content-schema` already defines five ranks (Robotics Explorer … Responsible AI Leader) used by `packages/scoring` | The existing rank table is shown; the brief's names are an open naming decision for the learning-design lead |
| "Subtle environmental animation" | §3.8: no parallax; anything moving more than 5 s needs pause | Ambient light motion has a visible Pause control and is off under reduced motion |
| "Sophisticated introduction animation" | §3.8 | ≤ 3 s, plays once per session, has Skip, never plays under reduced motion |
| "Do not automatically rotate models" | §3.8 | Same: no auto-rotate anywhere |
| 3D previews on category cards | Performance, one WebGL context per page | Category cards use drawn line illustrations; 3D lives in the hero and the explorer |
| Hotspots with evidence classes | §5.13.2: no claim, no hotspot (real robots) | The explorer uses an **original illustrative model**, labelled as such. Its hotspots explain general robotics, never claim anything about a product, and teach the five evidence classes with "what to look for" |
| Security and military systems category | ADR-012, `sensitive_system_no_3d` | Category is text and 2D only, describes human authorisation and governance, has no 3D control |

---

## 3. Revised information architecture

```
Home  /
├─ Robotics Universe  /universe            category guide + published profiles
│   ├─ /universe/category/[code]            category view, twelve static pages (screen_map S-02 state)
│   └─ /universe/[slug]                     evidence profile, with media region (2D, or 3D when a published asset exists)
├─ Explore  /explore                        interactive 3D explorer (illustrative models), 2D fallback
├─ Readiness Academy  /ready                three pathways, missions, rank catalogue
│   ├─ /ready/work, /ready/work/path/*      Path A: workforce readiness (published)
│   ├─ /ready/members/*                     Paths B and C: early access while reviews finish
│   └─ /ready/demo-or-deployment            interactive challenge
├─ Dreams & Nightmares  /dreams-nightmares  speculative zone hub (fiction-labelled)
├─ Case Studies  /ready/cases               decision scenarios (existing route, now a primary destination)
└─ My Journey  /journey                     pathways map, rank criteria, what to do next; links to /profile for account settings
```

Account actions (Sign in, Create account) move out of the primary list into a separate group in
the header, so the seven destinations read as places, not chores.

Every page answers: where am I (`aria-current`, eyebrow and breadcrumb), what can I explore (cards
with one clear action), how do I return (breadcrumb, persistent header), what have I learned (journey
map), what next (a "next step" band at the foot of each hub).

---

## 4. Component and route impact

### 4.1 Packages

| Package | Change |
|---|---|
| `packages/ui` | Evolved dark tokens; new tokens (glass, teal, amber, dusk, valence); immersive component classes (`ds-bleed`, `ds-glass`, `ds-eyebrow`, `ds-btn`, header and footer restyle); `AppShell` gains an optional `actionItems` group. No API removed |
| `packages/viewer3d` **(new, per ADR-007)** | `three` + `@react-three/fiber` v9. Renderer creation isolated in one module. WebGL 2 detection, demand frame loop, simple performance fallback. Original procedural models (illustrative humanoid, illustrative industrial arm), hero scene, explorer scene. No drei: the few helpers needed are written in-house to keep the production dependency tree small (deviation from ADR-007 recorded here) |

### 4.2 Routes

| Route | Change |
|---|---|
| `/` | Rebuilt: cinematic hero (3D, intro with Skip, 2D poster fallback) and the nine sections |
| `/universe` | Rebuilt: category guide and profile cards with maker, category, deployment status, maturity and media availability |
| `/universe/category/[code]` **(new)** | One statically generated page per category (humanoid, industrial, healthcare, domestic, mobility, agricultural, drones, research, security). A path rather than `?category=` so each category has its own URL, title, canonical and sitemap entry. Autonomous vehicles and delivery robots share **mobility**; **research** covers lab and inspection platforms. Security is text and 2D only, with a policy notice |
| `/universe/[slug]` | Cinematic header and media region; evidence rendering unchanged |
| `/explore` **(new)** | Interactive 3D explorer |
| `/ready` | Becomes the Readiness Academy: pathways A/B/C, missions, rank catalogue |
| `/dreams-nightmares` **(new)** | D&N hub with dawn/dusk identity and fiction label |
| `/journey` **(new)** | My Journey |
| Header and footer (all routes) | New navigation and account group |
| `sitemap`, e2e route list | New routes added |

### 4.3 Untouched

Studio, auth, account, corrections, member documents, all migrations, RLS, scoring and case
engines, readiness lesson content.

---

## 5. Roadmap

| Phase | Scope | This increment | Next |
|---|---|---|---|
| 1 Visual | Tokens, shell, navigation, homepage, responsive | **Done** | Theme switch (light/dark/system) stored in `user_profiles.settings`; self-hosted Inter once #DL141 closes |
| 2 Universe | Category guide, category view, profile cards, profile header | **Done** (placement by kind-of-work tags) | Migration: `content.robot_categories` lookup + `entities.category_code` in the snapshot and Studio form, so humanoids and drones can be placed by form factor; manufacturer name in the snapshot |
| 3 3D | Viewer package, explorer, hotspots, viewpoints, 2D, fullscreen | **Done** for illustrative models | `tools/asset-pipeline` (ADR-008); `public.published_assets_3d` view that excludes `sensitive_system_no_3d`; real-robot viewer on `/universe/[slug]?view=3d` with claim-backed hotspots (`hotspots_json` → claim ids) |
| 4 Learning | Pathways, missions, progression | **Partly**: academy, missions, rank catalogue, journey map. **Increment 1 (2026-12-13):** lesson checks as practice quizzes (`content.quizzes`, `learning.quiz_attempts`/`quiz_answers`), published from the Studio (`/studio/lessons`); the `score-attempt` Edge Function scores saved answers as `scoring_service` (ADR-010); private practice record on `/journey`. Practice never counts towards milestones. **Increment 3 (2026-12-14):** assessed checks (`/ready/checks`) on held-out banks imported in the Studio (`/studio/checks`); provisional evidence confirmed by a 7-day re-check; levels and ranks computed by `@platform/scoring` in the Edge Function and shown on `/journey`. **Increment 5 (2026-12-16):** the eight core badges awarded in SQL from confirmed levels only (`learning.award_badges`, each award recording the evidence it rests on) with lenses unlocked by core badges, and `/academy` (ACA-12), the public competency framework with the five competencies, four levels, five ranks, eight badges and the reader's own state | Writing and reviewing the real item banks (EP-21) and calibrating pass marks, rank thresholds and badge criteria; case-study rubric evidence; Paths B and C published after policy review |
| 5 Polish | Motion, performance, a11y, SEO, tests | Unit tests, typecheck, lint, build; axe and keyboard routes extended; hotspot markers kept apart on screen (SC 2.5.8) | Visual regression for fiction labels; Lighthouse budget in CI; real-device GPU testing |

### 5.1 External assets and licences still needed

- Licensed GLB models for real robots (each with its own LICENSE, through the ADR-008 gates).
- A typeface licence decision (#DL141) if Inter is to be self-hosted.
- Commissioned concept models and illustrations for Dreams & Nightmares (ADR-012 provenance log).
- The illustrative models in `packages/viewer3d` are original procedural geometry written for this
  project (Apache-2.0 with the code); they need no external licence.
