<p align="center">
  <img src=".github/assets/banner.svg" alt="RobotID. Know the robots. Be ready: for your work, your home and your safety." width="100%">
</p>

<p align="center">
  <a href="https://robotid.ikaruslabs.net"><strong>Live site</strong></a> ·
  <a href="#how-a-claim-gets-published">How it works</a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="CONTRIBUTING.md">Contribute</a> ·
  <a href="#roadmap">Roadmap</a>
</p>

<p align="center">
  <a href="https://github.com/IkarusAILabs/RobotID/actions/workflows/ci.yml"><img src="https://github.com/IkarusAILabs/RobotID/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
</p>

---

## Know the robots. Be ready.

Robots and physical AI are no longer a future topic. Warehouse robots, robotaxis, delivery robots and drones are already at work; humanoids are being piloted in factories; home robots and cameras sit in our living rooms; robots and drones are used in wars that we watch on our phones.

Most people meet this change through hype or fear. **RobotID is a learning platform that helps adults defend themselves by being ready**, in three areas:

| | The question people ask | What RobotID gives them |
|---|---|---|
| **Work and career** | *Is my work about to change?* | Which tasks robots and physical AI are already deployed for, which are only piloted or demonstrated, with sources and dates; how to tell a demo from a deployment; skills that complement machines; how to plan a move |
| **Home and personal safety** | *Could a robot, drone or device be used against me?* | How home robots, drones and connected devices can be misused, from surveillance and stalking to hacking; how to secure your own devices; how to document and report misuse; your rights |
| **Conflict and security** | *What do robots mean for war and for my safety?* | What military and security robots verifiably do and who controls them; the law and treaties; how robot footage is used to mislead; where official civil-protection guidance is |

### Why you can trust it

Readiness advice is only as good as the facts under it. So RobotID is built on an **evidence record** in which every statement carries its proof. For each robot you can see:

- **what it is**, with a maturity label (existing, emerging or speculative) and its deployment status, from concept to commercially available;
- **what it can verifiably do**, claim by claim, each with an **evidence class**: independently verified, manufacturer documented, research demonstrated, publicly reported, or unverified;
- **where each claim comes from**: the exact words, quoted from a source we stored when we read it, so anyone can check them;
- **who checked it**: nothing is published until a second editor has reviewed it.

We do not rate threats, rank robots or score jobs, and we never teach how to disable or attack a robot or drone. Being ready means understanding, protecting yourself, and knowing what to do. RobotID is for adults, is built by Ikarus AI Labs, and is not affiliated with any robot maker it covers.

## What works today

| | |
|---|---|
| **Public robot profiles** | 39 robots are published at `/universe` (as of 31 December 2026), from humanoids and robot arms to delivery robots, drones and farm machines. Another 15 are prepared for review, including space, ocean and in-body robots. Each profile shows its maturity label, deployment status, last-verified date, software stack and what is documented about safety standards, and every claim with its quote, its source and the kind of source. An updated profile keeps its earlier values, with dates. So far every published claim rests on the maker's own documents; independent evidence is the main gap |
| **Search, filters and Compare** | A Search button on every page finds a robot by name, maker or kind and opens its profile; it forgives small spelling slips. The Universe page also shows the robots added most recently and what changed. Search there and filter by category, maturity, deployment status and evidence class; the filters live in the address, so a search can be shared. `/universe/compare` puts two or three robots side by side, fact by fact with each value's evidence class, with no total, score or winner |
| **Robotics Universe and Explore** | Twelve categories (`/universe/category/<code>`), including space, ocean and in-body robots, a map of which robots share a capability (`/universe/connections`), and an interactive 3D explorer (`/explore`) of 14 illustrative models with hotspots, viewpoints, keyboard control and a full 2D view. No real-robot model is published yet. Security and military systems are text and 2D only |
| **Observatory** | `/observatory`: what changed each month, where each robot stands, and what is not covered yet, always with the totals behind each count |
| **Trust pages** | `/methods` explains how a profile is checked and what every label means; `/corrections` lists every correction and withdrawal, and readers can report an error. The trust pages are still marked as drafts |
| **Readiness Academy** | `/ready`: three pathways with missions; `/ready/checks`: assessed checks in five skills at two levels (Recognise and Apply); `/case-studies`: scored case studies, starting with "The cobot near miss"; `/journey`: your own levels, ranks and badges; `/academy`: the public competency framework. Results that count are scored on the server, never in the browser. Pass marks, ranks and badges are provisional until they are calibrated |
| **Editorial Studio** | Staff-only, with MFA required. Editors record sources, write claims and attach quotes, which are checked word for word against the stored source. They can import a prepared profile, assess how autonomous a robot is in each use, and record licences for 3D models. A step-by-step staff guide is built in |
| **Four-eyes review** | Automated checks, then claim review and editorial review by someone other than the author; sensitive topics add policy review and a senior sign-off. Each review is bound to the exact version it approved |
| **Accounts and settings** | By invitation for now, adults only (age screen), sign-in with email codes (no passwords), privacy controls, data export and deletion with a 14-day grace window. Display settings on `/profile`: reduce motion, prefer 2D views over 3D, and larger text, applied before the page first paints |
| **Data rights** | Download your data, delete your account, request erasure or complain from `/profile` and `/privacy`; admins work the queue with statutory deadlines at `/studio/admin/accounts` |
| **Quality gates** | Every pull request runs lint, type checks, unit tests, database tests (pgTAP), accessibility checks (axe), browser tests, a JavaScript size budget, page-speed and layout-shift checks, and secret and dependency scans. Browser tests against a real Supabase run on `main` and on pull requests that touch the database, sign-in or learning code |
| **Operations** | Structured server logs with personal data scrubbed and a request ID on every response; `/health` reports whether the database can be read; a scheduled check smoke-tests the live site, its sign-in journey and whether it runs the latest `main` |

## How a claim gets published

```mermaid
flowchart LR
  A[Editor reads a source<br/>and stores its text] --> B[Writes a claim<br/>with an evidence class]
  B --> C[Attaches a quote<br/>checked word for word]
  C --> D{Another editor<br/>reviews the claim}
  D -- rejected --> B
  D -- approved --> E[Automated checks]
  E -- fail --> B
  E -- pass --> F{Editorial review<br/>by someone else}
  F -- changes needed --> B
  F -- accepted --> G[Policy review and senior<br/>sign-off, if sensitive]
  G --> H[Published version,<br/>locked and dated]
```

The database enforces these rules itself rather than trusting the app: row-level security on every table, status changes only through workflow functions, and published versions that cannot be edited.

## Built with

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · three.js with React Three Fiber · Supabase (Postgres 17, Auth) · pnpm workspaces · Vitest · Playwright with axe · pgTAP · GitHub Actions

| Folder | What is in it |
|---|---|
| [`apps/web`](apps/web) | The website and the Studio (Next.js) |
| [`packages/ui`](packages/ui) | Design system: tokens, labels, notices, forms |
| [`packages/viewer3d`](packages/viewer3d) | WebGL viewer (three.js, React Three Fiber): capability checks, illustrative models, hero and explorer scenes |
| [`packages/content-schema`](packages/content-schema) | Content vocabularies and generated database types |
| [`packages/case-engine`](packages/case-engine), [`packages/scoring`](packages/scoring) | Learning engines: server-side quiz and progression scoring (`scoring`, live), case-study engine that plays and scores the published cases (`case-engine`, live) |
| [`supabase`](supabase) | Migrations, row-level security, workflow functions, pgTAP tests, seed data |
| [`tools/schema-lint`](tools/schema-lint) | Checks the schema against the design rules |
| [`tools/asset-pipeline`](tools/asset-pipeline), [`assets`](assets) | Licence, policy and size gates for future 3D model files (no real-robot models yet) |
| [`tools`](tools) | Also: the JavaScript size budget, the third-party origin check and the licence check run in CI |
| [`architecture`](architecture) | Architecture, decision records, database design, user journeys, design system, backlog |
| [`docs/editorial`](docs/editorial) | Worked guides for editors and the readiness content policy |
| [`docs/release`](docs/release), [`release`](release) | Release and incident runbooks, and the release gates |

The site is deployed by Ikarus AI Labs from `main` to a Node.js host ([ADR-017](architecture/adr/ADR-017-self-hosted-node-on-hostinger.md)); a merge to `main` reaches the live site within a few minutes, and the `live-site` workflow flags when the site falls behind. Database migrations are applied to the hosted **staging** project, which the live site uses today, by the `deploy-db` workflow after CI passes. The web code can therefore be live a few minutes before its migration. A manual, reviewed production workflow (`deploy-db-production`) exists, but the production project is not set up yet ([supabase/README.md](supabase/README.md)).

## Run it locally

You need Node 24, pnpm 10, and (for the database) Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development).

```bash
pnpm install
supabase start                       # local Postgres, Auth and a test mailbox
pnpm --filter @platform/web dev      # http://localhost:3000
```

Put the local URL and publishable key from `supabase status` into `apps/web/.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The site also runs without them, in a clearly labelled "not configured" mode.

Seeded test accounts and the shared test MFA secret are listed in [supabase/README.md](supabase/README.md#test-accounts-local-and-ci-only). Before you open a pull request:

```bash
pnpm lint && pnpm typecheck && pnpm test
```

## Roadmap

*Status on 24 December 2026.*

- **Built:** the evidence record and Studio with four-eyes review; 39 published robot profiles with version history; the Robotics Universe with search, Compare and connections; the Observatory; the 3D explorer; the Readiness Academy with assessed checks and scored case studies; accounts and data rights; and the engineering base (CI gates, performance budgets, logs, live-site checks and release gates).
- **Now, mostly review work:** 26 more prepared profiles to import and review; the first autonomy assessments, once their definitions are approved; licence reviews for the first real-robot 3D models; and independent sources to set beside the makers' own claims.
- **Next:** calibration of pass marks, ranks and badges; more case studies; **Home and personal safety** (after counsel review) and **Conflict and security** (after policy review).
- **Before a formal public release:** the production database, a counsel-reviewed privacy notice and terms, the naming check and an independent accessibility audit.
- **Then:** the remaining Academy paths, and *Dreams & Nightmares*: the beneficial and harmful futures worth preparing for, kept clearly apart from the evidence record.

The detailed plan is in [architecture/product_backlog.md](architecture/product_backlog.md). What must be true before the closed beta and the public release is tracked in [release/gates.json](release/gates.json); see the [release runbook](docs/release/runbook.md).

## Contributing

We welcome help with code, accessibility, design, and above all **evidence and readiness**: robots to cover, better sources, corrections, and expertise on work, digital safety and civil protection. Read [CONTRIBUTING.md](CONTRIBUTING.md) to start. The people who have helped are credited in [CONTRIBUTORS.md](CONTRIBUTORS.md).

## Licence

- **Code** is licensed under the [Apache License 2.0](LICENSE).
- **Documentation and editorial content** (the Markdown files, and the text of lessons and cases in `apps/web/lib/readiness/`) is licensed under [Creative Commons Attribution 4.0](LICENSE-CONTENT). Please credit "RobotID, Ikarus AI Labs" and link to the source.
- **Names and logos** are not licensed: see [TRADEMARKS.md](TRADEMARKS.md). "RobotID" is a working name subject to trade-mark clearance.
- **Quoted third-party material** (for example source quotes in evidence profiles) belongs to its owners.

Contributions are accepted under the same terms (see [CONTRIBUTING.md](CONTRIBUTING.md)). Nothing in this repository is legal advice.
