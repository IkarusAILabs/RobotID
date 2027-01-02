<p align="center">
  <img src=".github/assets/banner.svg" alt="RobotID. Discover robotics solutions. Understand their evidence." width="100%">
</p>

# RobotID — Discover robotics solutions. Understand their evidence.

<p>
  <a href="https://robotid.ikaruslabs.net"><strong>Live site</strong></a> ·
  <a href="https://ikaruslabs.net/robotid">Project page</a> ·
  <a href="#what-works-today">What works today</a> ·
  <a href="#the-marketplace-what-exists-and-what-does-not">Marketplace status</a> ·
  <a href="#how-a-claim-gets-published">How a claim gets published</a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p>
  <a href="https://github.com/IkarusAILabs/RobotID/actions/workflows/ci.yml"><img src="https://github.com/IkarusAILabs/RobotID/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
</p>

**RobotID aims to connect people and organisations that have a problem to solve with emerging robotics companies that may solve it, and to show what evidence supports each claim.**

Robotics is hard to buy into. Demo videos look like deployments, specifications are hard to compare, and it is often unclear who checked what. RobotID is being built to make robotics solutions easier to find, understand, compare and evaluate.

**Where the project is on 1 January 2027:**

| Part | State |
|---|---|
| **Evidence record:** robot profiles with sourced claims, search, filters and Compare | Online, with 48 published profiles |
| **Provider marketplace:** companies present solutions, customers find and contact them | In development. Partly built, switched off, and not open to anyone outside the team |
| **Formal release** | Not yet. The site can be read by anyone, accounts are by invitation, and [release gates](release/gates.json) are still open, including legal review and name clearance |

RobotID is an [Ikarus AI Labs](https://ikaruslabs.net/) project. It is not affiliated with any robot maker it covers.

## Start with the problem, not with a robot

A customer rarely begins with a model number. These are the questions RobotID is designed around, and what it can answer so far:

| The customer asks | Today |
|---|---|
| 1. What problem needs to be solved? | Planned. The list of problems and industries exists in the code, but nobody can search by it yet |
| 2. Which robotics solutions address it? | Planned |
| 3. How does each solution work? | Partly: profiles, categories, and a 3D explorer of illustrative models |
| 4. What tasks can it perform? | Yes, claim by claim, for published robots |
| 5. Is it deployed, piloted or only announced? | Yes: a sourced deployment status |
| 6. How mature is it? | Yes: a maturity label |
| 7. What evidence supports its claims? | Yes: each claim has an evidence class, a quote and a source |
| 8. Which standards does it document? | Yes: what the maker documents about safety standards, as far as we found it |
| 9. How can I contact the provider? | Planned: an enquiry to the company |

## Evidence, not certification

Every statement in a robot profile carries its proof:

- **what the robot is**, with a maturity label (existing, emerging or speculative) and its deployment status, from concept to commercially available;
- **what it can do**, claim by claim, each with an **evidence class**: independently verified, manufacturer documented, research demonstrated, publicly reported, or unverified;
- **where each claim comes from**: the exact words, quoted from a source we stored when we read it, so anyone can check them;
- **who checked it**: nothing is published until a second editor has reviewed it;
- **what changed**: an updated profile keeps its earlier values, with dates.

How to read it:

- **A manufacturer's claim is not independent verification.** Today all 316 published claims rest on the makers' own documents. Independent evidence is the main gap.
- **A standard that a maker mentions is not proof of compliance.**
- **A profile is not a certificate, a safety guarantee or a recommendation.** We do not test robots.
- **"Commercially available" is a sourced status with a date,** not a promise that you can buy the robot where you are.

We do not rate threats, rank robots or score jobs, and we never teach how to disable or attack a robot or drone. RobotID is for adults.

## What works today

| | |
|---|---|
| **Public robot profiles** | 48 robots are published at `/universe` (as of 1 January 2027), from humanoids and robot arms to delivery robots, drones and farm machines. Another 17 are prepared for review, including space, ocean and in-body robots. Each profile shows its maturity label, deployment status, last-verified date, software stack and what is documented about safety standards, and every claim with its quote, its source and the kind of source. An updated profile keeps its earlier values, with dates. So far every published claim rests on the maker's own documents; independent evidence is the main gap |
| **Search, filters and Compare** | A Search button on every page finds a robot by name, maker or kind and opens its profile; it forgives small spelling slips. The Universe page also shows the robots added most recently and what changed. Search there and filter by category, maturity, deployment status and evidence class; the filters live in the address, so a search can be shared. `/universe/compare` puts two or three robots side by side, fact by fact with each value's evidence class, with no total, score or winner |
| **Robotics Universe and Explore** | Twelve categories (`/universe/category/<code>`), including space, ocean and in-body robots, a map of which robots share a capability (`/universe/connections`), and an interactive 3D explorer (`/explore`) of 14 illustrative models with hotspots, viewpoints, keyboard control and a full 2D view. No real-robot model is published yet. Security and military systems are text and 2D only |
| **Observatory** | `/observatory`: what changed each month, where each robot stands, and what is not covered yet, always with the totals behind each count |
| **Trust pages** | `/methods` explains how a profile is checked and what every label means; `/corrections` lists every correction and withdrawal, and readers can report an error. The trust pages are still marked as drafts |
| **Readiness Academy** (supporting content) | `/ready`: three pathways with missions; `/ready/checks`: assessed checks in five skills at two levels (Recognise and Apply); `/case-studies`: scored case studies, starting with "The cobot near miss"; `/journey`: your own levels, ranks and badges; `/academy`: the public competency framework. Results that count are scored on the server, never in the browser. Pass marks, ranks and badges are provisional until they are calibrated |
| **Editorial Studio** | Staff-only, with MFA required. Editors record sources, write claims and attach quotes, which are checked word for word against the stored source. They can import a prepared profile, assess how autonomous a robot is in each use, and record licences for 3D models. A step-by-step staff guide is built in |
| **Four-eyes review** | Automated checks, then claim review and editorial review by someone other than the author; sensitive topics add policy review and a senior sign-off. Each review is bound to the exact version it approved |
| **Accounts and settings** | By invitation for now, adults only (age screen), sign-in with email codes (no passwords), privacy controls, data export and deletion with a 14-day grace window. Display settings on `/profile`: reduce motion, prefer 2D views over 3D, and larger text, applied before the page first paints |
| **Data rights** | Download your data, delete your account, request erasure or complain from `/profile` and `/privacy`; admins work the queue with statutory deadlines at `/studio/admin/accounts` |
| **Quality gates** | Every pull request runs lint, type checks, unit tests, database tests (pgTAP), accessibility checks (axe), browser tests, a JavaScript size budget, page-speed and layout-shift checks, and secret and dependency scans. Browser tests against a real Supabase run on `main` and on pull requests that touch the database, sign-in or learning code |
| **Operations** | Structured server logs with personal data scrubbed and a request ID on every response; `/health` reports whether the database can be read; a scheduled check smoke-tests the live site, its sign-in journey and whether it runs the latest `main` |

## The marketplace: what exists and what does not

Three decisions are fixed:

- **Who it is for:** emerging robotics companies and their solutions.
- **How it works:** lead generation. A customer sends an enquiry and the company answers directly. Nothing is bought or paid for on RobotID.
- **What it assures:** information with its evidence. Not certification.

| State | Part |
|---|---|
| **Built, switched off** | Company workspaces with members, roles and invitations ([ADR-019](architecture/adr/ADR-019-marketplace-schema-and-company-roles.md)) |
| **Built, switched off** | Solution drafts: the problems and industries they address, capabilities, specifications marked as *measured* or *target*, and images ([ADR-021](architecture/adr/ADR-021-solutions-drafts-and-locked-copies.md)) |
| **Built, switched off** | Submission and review. A moderator looks the company up in a register and checks that the listing is complete and not misleading, then publishes a locked copy ([ADR-022](architecture/adr/ADR-022-what-publishing-a-listing-means.md)) |
| **Built, switched off** | Safeguards: reporting a listing, suspending a company, a recorded decision before anyone outside the team is invited ([ADR-023](architecture/adr/ADR-023-marketplace-safeguards.md)), and a way for companies to object to a decision ([ADR-024](architecture/adr/ADR-024-objecting-to-a-decision.md)) |
| **Built, switched off** | What a company states about standards and cybersecurity, the documents behind it, and labels for how far a document was checked and whether it is still current. Never a score or a certificate ([ADR-020](architecture/adr/ADR-020-supplier-assurance-model.md), [ADR-025](architecture/adr/ADR-025-evidence-and-its-review.md)) |
| **Decided, not built** | Customer enquiries ([ADR-018](architecture/adr/ADR-018-marketplace-scope-and-switch.md)) |
| **Planned** | Finding solutions by problem, and comparing alternative solutions |
| **Not offered** | Orders, payments, contracts, certification, or a "verified company" badge |

**The published robot profiles are not listings.** Our editors wrote them from public sources. The makers did not submit them, and a profile does not mean that the maker takes part in RobotID.

Before anyone outside the team can use the marketplace, the legal and safety assessments listed in ADR-018 have to be done. Opening it to everyone is not possible yet: the database refuses that setting.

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

## Readiness Academy: understanding robots before you choose one

RobotID began as a learning platform, and that part still works. It now supports the main purpose: people who can tell a demonstration from a deployment ask better questions of a provider. It is also useful to readers who will never buy a robot.

| Area | The question people ask | What it offers |
|---|---|---|
| **Work and career** | *Is my work about to change?* | Which tasks robots and physical AI are already deployed for, which are only piloted or demonstrated, with sources and dates; how to tell a demo from a deployment; skills that complement machines; how to plan a move |
| **Home and personal safety** | *Could a robot, drone or device be used against me?* | How home robots, drones and connected devices can be misused, from surveillance and stalking to hacking; how to secure your own devices; how to document and report misuse; your rights |
| **Conflict and security** | *What do robots mean for war and for my safety?* | What military and security robots verifiably do and who controls them; the law and treaties; how robot footage is used to mislead; where official civil-protection guidance is |

The Work and career area is open. A first guide to home robot safety is online too. The rest of Home and personal safety waits for counsel review, and Conflict and security waits for policy review.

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

*Status on 1 January 2027. "Next" is work that is under way or comes first. "Later" is a direction, not a promise.*

| Theme | Exists | Next | Later |
|---|---|---|---|
| **1. Evidence and profile quality** | 48 published profiles with version history; Studio with four-eyes review; corrections log | Review the 17 prepared profiles; first autonomy assessments, once their definitions are approved; licence reviews for the first real-robot 3D models | Regular re-checks across a larger catalogue |
| **2. Provider and solution discovery** | Robotics Universe and search for robots. Company workspaces and listings, switched off | The assessments that must come before a pilot with invited companies | Opening listings to the public |
| **3. Problem-led search and comparison** | Filters and Compare for robot profiles. A list of problems and industries, not yet searchable | Search for solutions by problem and industry | Comparing alternative solutions for one problem |
| **4. Provider lead generation** | Nothing yet | Enquiries from a signed-in customer to one company, answered by email | To be decided after a pilot |
| **5. Sector and application intelligence** | Twelve robot categories; the Observatory | Link solutions to sectors and applications | Sector and application overviews |
| **6. Evidence-based standards and assurance** | What makers document about safety standards, on profiles. For company listings, switched off: labels that keep apart what a company states, what was checked and what is current | Advice on the wording of the labels, and a person confirming the list of standards | More standards and regulatory topics |
| **7. Independent verification and partnerships** | An evidence class for independent verification. No published claim has it yet | Independent sources beside the makers' own claims | Partnerships with test laboratories, universities and standards experts |

- **Supporting content:** calibration of pass marks, ranks and badges; more case studies; the two Academy areas that still need review; and *Dreams & Nightmares*, the beneficial and harmful futures worth preparing for, kept clearly apart from the evidence record.
- **Before a formal public release:** the production database, a counsel-reviewed privacy notice and terms, the naming check, an independent accessibility audit and the other open gates.

The detailed plan is in [architecture/product_backlog.md](architecture/product_backlog.md). What must be true before the closed beta and the public release is tracked in [release/gates.json](release/gates.json); see the [release runbook](docs/release/runbook.md).

## RobotID within Ikarus AI Labs

[Ikarus AI Labs](https://ikaruslabs.net/) is an independent research and open-source engineering initiative focused on understanding, securing and controlling increasingly autonomous AI and robotic systems. RobotID is its robotics project. The others work on software:

| Project | What it is for |
|---|---|
| [SafeAI](https://github.com/IkarusAILabs/SafeAI) ([page](https://ikaruslabs.net/safeai)) | Understand what an AI agent could do before you deploy it |
| [TrapAI](https://github.com/IkarusAILabs/TrapAI) | Notice suspicious or unauthorised AI activity with decoys (early) |
| [HaltAI](https://github.com/IkarusAILabs/HaltAI) ([page](https://ikaruslabs.net/haltai)) | Rehearse and verify the containment of AI workloads (research prototype, simulated) |
| [OpenPulse](https://github.com/IkarusAILabs/OpenPulse) ([page](https://ikaruslabs.net/openpulse)) | Evidence for decisions about software dependencies |

They share an approach: show the evidence, and say what is unknown. RobotID shares no code, data or service with them, and they do not assess the robots shown here.

## Contributing

We welcome help with code, accessibility, design, and above all **evidence**: robots to cover, better sources, independent tests, corrections, and expertise on robotics, standards, work, digital safety and civil protection. Read [CONTRIBUTING.md](CONTRIBUTING.md) to start, or join [Discussions](https://github.com/IkarusAILabs/RobotID/discussions), for example [What evidence should robotics providers publish?](https://github.com/IkarusAILabs/RobotID/discussions/126) The people who have helped are credited in [CONTRIBUTORS.md](CONTRIBUTORS.md).

## Licence

- **Code** is licensed under the [Apache License 2.0](LICENSE).
- **Documentation and editorial content** (the Markdown files, and the text of lessons and cases in `apps/web/lib/readiness/`) is licensed under [Creative Commons Attribution 4.0](LICENSE-CONTENT). Please credit "RobotID, Ikarus AI Labs" and link to the source.
- **Names and logos** are not licensed: see [TRADEMARKS.md](TRADEMARKS.md). "RobotID" is a working name subject to trade-mark clearance.
- **Quoted third-party material** (for example source quotes in evidence profiles) belongs to its owners.

Contributions are accepted under the same terms (see [CONTRIBUTING.md](CONTRIBUTING.md)). Nothing in this repository is legal advice.
