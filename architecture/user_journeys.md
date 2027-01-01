# RobotID: user journeys

**Date:** 2026-12-10
**Status:** Stage 1 — approved 2026-12-10 (revision 2.5); revision 2.6 (2026-12-10): under-18 re-verification changes applied to J01, J02, J15 and J22 (#DL162–#DL165); account-deletion grace window and age-screen approach subject to counsel confirmation (#DL123, #DL103, #DL162). Design document only. Nothing has been built.
**Product version:** brief v2.4 (revised_product_brief.md (internal))
**Companion Stage 1 docs:** [screen_map.md](screen_map.md) (screen inventory, states, analytics events, wireframes) · [architecture_overview.md](architecture_overview.md) · [database_design.md](database_design.md) · [design_system.md](design_system.md) · [product_backlog.md](product_backlog.md) · risk_register.md (internal) · [adr/](adr/)
**Stage 1 reconciliation (2026-12-10):** aligned with the other Stage 1 documents; schema/table names follow [database_design.md](database_design.md); rules set during reconciliation are tagged [Stage 1 reconciliation — proposed]; index and consolidated decisions in [README.md](README.md).
**Binding inputs:** [_conventions.md](_conventions.md) (routes, roles, module IDs) · information_architecture.md (internal) · dreams_and_nightmares_extension_spec.md (internal) · speculative_concepts_catalogue.md (internal) · project_dragonfly_case_study_design.md (internal) · competency_and_progression_framework.md (internal) · target_audience_analysis.md (internal) · under18_requirements.md (internal) · decision_log.md (internal)

---

## 0. How to read this document

- **Journey IDs** run J01–J22. Screen IDs (S-xx, ST-xx) and analytics event names refer to [screen_map.md](screen_map.md).
- **Routes** are the App Router routes in [_conventions.md](_conventions.md), used exactly. Screen *states* inside a route are written as query parameters or tabs (e.g. `/universe/[slug]?view=3d`). A route that the conventions do not list, but that a journey needs, is marked **[PROPOSED ROUTE]** and listed in "Decisions requiring approval".
- **Roles** are `anon`, `learner`, `editor`, `senior_editor`, `admin`, `research_service` ([_conventions.md](_conventions.md)).
- **Tags.** [ADOPTED DLxx] cites decision_log.md (internal). [Proposal] marks this document's own UX recommendations.
- **Module IDs** (`catalogue`, `evidence`, `connections`, `assets`, `futures`, `cases`, `academy`, `observatory`, `profile`, `studio`, `research-engine`, `auth`, `trust`) are given per journey so the backlog can trace work.

### Cross-cutting rules every journey obeys

| Rule | Effect on every journey | Basis |
|---|---|---|
| Adults only; no user-to-user (U2U) features | No comments, public profiles, usernames, sharing of learner content, leaderboards, AI chat. Corrections go privately to editors | DL05, DL08, DL09, DL10, DL12 |
| Every page is 2D-complete | 3D is an enhancement; no fact, hotspot or competency evidence is reachable only in WebGL | IA structural rule; DL43 |
| No score on robots or concepts | No threat score, ranking, gauge or traffic light; 11 attributes shown, never summed | DL18, DL22 |
| Fiction travels with the content | "SPECULATIVE CONCEPT — FICTIONAL" on every concept surface, including search results, cards, viewer canvas, share images | DL76 |
| Military and security systems are 2D-only | `sensitive_system_no_3d` removes the 3D control entirely | Brief §13; IA |
| Nothing publishes without a human | Research engine writes only to staging; second approver for sensitive content | DL27, DL37 |
| Server-side scoring only | The client submits answers; scores, levels, badges and achievements are written only by server functions | CPF scoring rule 1 |
| No credit for activity or for reading Nightmares | Completion, page views and time earn nothing | DL35; CPF rule 4 |
| Privacy-minimised analytics | First-party, aggregate, no third-party SDKs, no free text or DOB in events, no individual behavioural profiling, no device fingerprinting; a simple, free opt-out honoured everywhere (PECR Sch. A1 para. 5) | Brief §5.1; CPF analytics principles; #DL163 |
| Accessibility | WCAG 2.2 AA plus 2.3.3; non-drag 3D controls; 24 px targets; reduced motion honoured; no cognitive auth puzzles | DL43 |

### Mobile vs desktop baseline [Proposal]

Breakpoints follow Tailwind defaults: **mobile** < 768 px, **tablet** 768–1023 px, **desktop** ≥ 1024 px. Each journey has a "Mobile vs desktop" line; the global differences are:

| Concern | Mobile | Desktop |
|---|---|---|
| Primary navigation | Top bar (logo, search, account) + bottom tab bar: Home · Universe · D&N · Academy · Profile; Case Studies and Observatory in the header drawer (DS D8; #DL129) | Full seven-item header nav |
| Side panels (sources, hotspot details, step log) | Bottom sheets, full-height on demand | Docked right-hand panels |
| 3D | Opt-in full-screen viewer; 2D default when the device check fails or Save-Data is on | Inline viewer in the media region |
| Compare | Max 2 robots, swipeable columns with sticky attribute names | Up to 3 side-by-side columns |
| Connections | List/tree view is the default; graph opt-in | Graph default with list toggle |
| Fiction banner (concepts) | Sticky, compact one-line, never scrolls away | Sticky full banner |
| Editorial Studio | Not supported below 1024 px (read-only notice) | Full |

---

## 1. Personas recap: the wave-1 adult audience

MVP personas follow target_audience_analysis.md (internal) and DL05. All are 18+. P2b (teens), P3 (secondary students), P5 teachers of under-18s and under-13s are **out of scope** until a gate opens (DL06, DL07). Staff archetypes are role descriptions added for the Studio journeys, not researched personas.

| ID | Persona | Job to be done | Depth | Key journeys | Design implications |
|---|---|---|---|---|---|
| **P1** | Sam, 38, curious adult who follows tech headlines | "When a robot video goes viral, tell me within five minutes whether it is real, remote-controlled or actually deployed, and whether it affects me." | Explorer | J01, J03, J04, J05, J08, J10, J17 | Answer "how do we know?" before asking for sign-up; never alarmist or boosterish; evidence labels must not read as safety ratings |
| **P2a** | Aisha, 19, young adult | "Help me understand AI and robots well enough for my studies, my career and for not getting fooled online." | Explorer → Student | J01, J02, J09, J11, J13, J14 | Visual and mobile-first; arrives via channels shared with teens, so the 18+ screen and adult framing matter (LTBA) |
| **P4** | Priya, 21, engineering student; Tom, 24, public-policy master's | "Give me a reliable, citable picture of which robots really work autonomously." | Student → Pro | J04, J06, J07, J11, J12, J13, J14, J15 | Precise citations, version history ("what this page said on date X"), dates; will find and report errors (J17) |
| **P6** | Daniel, 33, robotics product manager | "Keep me current on who has really deployed what, with sources I can forward." | Pro | J04, J06, J07, J16 | Compare and Observatory; credibility is fragile; claim export is a later Pro feature |
| **P7** | Lena, 41, security architect | "Brief me on the security posture of robots coming into our sites and what to demand from vendors." | Pro (awareness only) | J04, J06, J16, J12 | Stops at CVE reference plus vendor mitigation; no exploit detail; military/security entries are text and 2D |
| Staff | **Editor** (researcher, learning designer, asset curator) | Turn research-engine output and briefs into reviewable drafts | — | J18, J19, J20 | Review packets, automated checks, no self-approval |
| Staff | **Senior editor** (policy reviewer, second approver, editorial lead) | Gate sensitive content; sign uplift tests; approve concept creation | — | J21, J19 | Four-eyes queue; written uplift test; external-review records |
| Staff | **Admin** | Manage staff roles, account operations (underage removal, data requests, DP complaints) | — | J22 | Two-person rule for privileged grants; audit trail |

---

## 2. Journey overview

```mermaid
flowchart LR
  subgraph Discover
    J01["J01 First visit"] --> J03["J03 Browse and search"]
    J03 --> J04["J04 Evidence profile"]
    J04 --> J05["J05 3D or 2D"]
    J04 --> J06["J06 Compare"]
    J04 --> J07["J07 Connections"]
    J04 --> J17["J17 Report a correction"]
    J01 --> J16["J16 Observatory"]
  end
  subgraph DN["Dreams and Nightmares"]
    J08["J08 Browse concepts"] --> J09["J09 CHRYSALIS 3D"]
    J08 --> J10["J10 DRAGONFLY view switch"]
    J09 --> J11["J11 Seven-stage challenge"]
    J10 --> J12["J12 Project Dragonfly case"]
  end
  subgraph Learn
    J02["J02 Sign-up 18+"] --> J13["J13 Quiz and re-check"]
    J13 --> J14["J14 Level, badge, achievement"]
    J11 --> J14
    J12 --> J14
    J14 --> J15["J15 Private progress, export, delete"]
  end
  subgraph Studio
    J18["J18 Claim pipeline"] --> J21["J21 Second approval"]
    J19["J19 New concept"] --> J21
    J20["J20 Licence check"] --> J21
    J22["J22 Role management"]
  end
  J01 --> J08
  J04 --> J02
  J11 --> J02
  J17 -.-> J18
```

---

## 3. Learner and visitor journeys

### J01 — First visit and orientation

| Field | Value |
|---|---|
| Persona | P1 Sam (also P2a) |
| Goal | Understand in under a minute what RobotID is and is not, and reach a trustworthy answer without an account |
| Entry points | Search result or news link to `/` or directly to `/universe/[slug]`; shared link (Open Graph card) |
| Modules | `catalogue`, `futures`, `trust` |
| Preconditions | None (`anon`). No session is created by browsing; pages are statically rendered and cached |
| Success criteria | Visitor reaches an evidence profile or the "Demo or deployment?" spotlight within 2 interactions; trust links visible above the fold on Home and in the footer; no sign-up prompt before the first answer |

```mermaid
journey
  title J01 First visit and orientation
  section Arrive
    Lands on Home from a news link: 3: Sam
    Reads what RobotID is and is not: 4: Sam
  section Orient
    Opens Demo or deployment spotlight: 5: Sam
    Checks how we verify via Methods link: 4: Sam
  section Act
    Searches a robot from the header: 4: Sam
    Reads the evidence profile without signing in: 5: Sam
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Arrives | S01 Home `/` | Static page (ISR). Hero: the product tagline "Discover robotics solutions. Understand their evidence." as the headline, an "Evidence, not certification" line, and one sentence on what a profile shows. Further down, the trust section says there are no threat scores and no rankings. No consent banner: analytics rely on the PECR Sch. A1 para. 5 statistical-purposes exception, disclosed in the privacy notice with a simple opt-out on `/privacy` (#DL163; counsel to confirm). The footer links to `/privacy` |
| 2 | Scans | S01 | Modules: "Demo or deployment?" spotlight; recently verified profiles (with dates); latest D&N piece with fiction label; featured case study; "Every claim dated and re-verified on a published schedule" (DL20 wording) linked to `/methods` |
| 3 | Opens spotlight | `/universe/[slug]#demo-or-deployment` | Jumps to the profile's capability section showing Demonstrated vs Claimed with context (lab / demo / pilot / deployment) |
| 4 | Checks trust | `/methods`, `/about` | Editorial lead, funding disclosure, evidence classes legend, re-verification intervals (DL38) |
| 5 | Searches | Header search overlay → `/universe?q=` | Results grouped: robots (with maturity label inline); "Speculative concepts (fictional)" group shown separately, linking into D&N (spec §5) |
| 6 | Optional | Home "Start here" | Links to Academy path 1 ("Robots, real and imagined") and the D&N hub |

**Edge and error cases**
- Deep link to an unpublished or withdrawn slug → 404 with search box and a note if the entity was merged (301 to the surviving slug via `entity_aliases`).
- Deep link to a superseded profile version → current version with a banner "You followed a link to the version of [date]; view it" (version history).
- Offline (installed PWA) → cached shell and previously visited public pages; offline page otherwise.
- Shared concept link arrives on a social platform → Open Graph image has the fiction label burned in (DL76).

**Accessibility notes.** Skip link; landmarks; plain-language summary first; labels as text plus icon; no auto-playing media or auto-rotating models on Home; spotlight imagery has full alt text.

**Mobile vs desktop.** Mobile Home is a single column in priority order: what this is → spotlight → search → recently verified → D&N → case study; trust links in the header drawer and the footer (#DL129). Desktop shows a two-column hero with spotlight beside it.

---

### J02 — Sign-up with 18+ screen and consent

| Field | Value |
|---|---|
| Persona | P2a Aisha; P4 Priya |
| Goal | Create an account to save progress, passing a neutral age screen and making informed choices |
| Entry points | "Save your progress" prompt after a retrieval check (J13), challenge start (J11), Dragonfly case start (J12); header "Sign in"; `/auth/sign-up` |
| Modules | `auth`, `profile`, `trust` |
| Preconditions | `anon`, possibly with a Supabase anonymous session holding interim progress. [Stage 1 reconciliation — proposed] An anonymous session can exist only after a passed age screen, so a guest converting to a full account reuses that screen record and skips step 1 |
| Success criteria | Account created only after a neutral date-of-birth (DOB) screen passes; terms accepted; optional choices off by default; anonymous progress linked; no cognitive puzzle at any step (WCAG 3.3.8) |

```mermaid
flowchart TD
  A["Prompt: save progress or Sign in"] --> B["/auth/sign-up step 1: date of birth (neutral, no cut-off hint)"]
  B -->|"18 or over"| C["Step 2: email (magic link / one-time code)"]
  B -->|"under 18"| U["Neutral refusal: 'We can't create an account'<br/>no retry hint, session flag set,<br/>anonymous progress deleted"]
  U --> U2["Offer: continue browsing public pages"]
  C --> D["Step 3: 18+ terms and privacy notice<br/>(required) + optional choices off by default"]
  D --> E["Email sent; 'check your inbox' screen"]
  E --> F["/auth/callback verifies token"]
  F -->|"valid"| G["Link anonymous session to new account;<br/>rank Level 1 · Robotics Explorer"]
  F -->|"expired or used"| H["Error: link expired, resend"]
  G --> I["Return to originating page with progress saved"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Chooses "Create account" | S26 `/auth/sign-up` | Step indicator (1 of 3). Copy: "RobotID is for adults." No mention of the age threshold in the DOB step (B5) |
| 2 | Enters DOB (day, month, year as three labelled number fields; no date picker required) | S26 step 1 | `account.record_age_screen()` computes age; result only. DOB is **never stored**: an `account.age_screen_records` row holds the outcome (as in [database_design.md](database_design.md)) and must precede **any** session or account, including anonymous sessions and staff accounts [Stage 1 reconciliation — proposed]. Under-18 result: neutral message; sets a session-scoped flag that blocks immediate re-entry; increments the aggregate `child_use_signals` count (failed age screens) for the LTBA record (B6), with no identifier |
| 3 | Enters email | S26 step 2 | Supabase Auth email OTP / magic link only (no passwords, #DL98); one-time code field supports paste and autofill; no CAPTCHA puzzle (rate limits only at launch, #DL99) |
| 4 | Accepts terms | S26 step 3 | Required: "I accept the terms (adults only, 18+)" with links to `/terms` and `/privacy`. Optional, unchecked: "Email me retrieval reminders" (CPF: reminders opt-in, no loss language); "Use my anonymised answers in the learning-gain study" (DL47). Each choice recorded with version and timestamp in `account.consent_records` |
| 5 | Confirms email | S27 `/auth/callback` | Verifies; links any anonymous user (`is_anonymous`) to the permanent identity; moves interim `quiz_attempts`/`case_study_attempts` to the user; grants rank 1 |
| 6 | Returns | Originating route | Toast "Progress saved"; continue-learning card appears on Home |
| 7 | Later sign-in | S25 `/auth/sign-in` | Magic link or one-time code; no password, so no reset flow (`/auth/reset` not built, #DL98) |

**Edge and error cases**
- Under-18 DOB: no account and no session (the screen precedes any anonymous session, so there is no interim progress to delete), generic copy ("We can't create an account for you. You can still read public pages."), no "come back when you're 18" countdown. Re-entry in the same browser session shows the same message (B5 good practice).
- Implausible DOB (future date, age > 120) → inline validation, not a refusal.
- Email already registered → "If an account exists, we've sent a sign-in link" (no account enumeration).
- Magic link opened on a different device → works; anonymous progress on the first device is not linked; message offers "Sign in on this device to keep it".
- Callback token expired → S27 error state with "Send a new link".
- Child-signal report from a third party → admin journey J22 (underage-account removal, immediate, no grace window; #DL165).
- **The screen does not keep children out** (#DL162). A child who enters a false date can pass it. The screen is one layer and a record; the adults-only position rests on the LTBA and low-risk assessments, Children's Code-conformant defaults for all users, child-signal monitoring and immediate removal (ADR-015).

**Accessibility notes.** Each DOB part has its own label and `autocomplete="bday-day|bday-month|bday-year"`; errors announced with `aria-live`; focus moves to the first error; no time limits; step headings; 3.3.8 satisfied (magic link, paste allowed, no puzzles).

**Mobile vs desktop.** Same single-column form; numeric keypad on mobile for DOB; magic link opens the installed PWA where supported.

---

### J03 — Browsing and searching Robotics Universe

| Field | Value |
|---|---|
| Persona | P6 Daniel; P1 Sam |
| Goal | Find relevant robots by category, maturity, autonomy mode, deployment status or evidence class |
| Entry points | Header nav "Robotics Universe"; header search; Home cards; Academy lesson links |
| Modules | `catalogue` |
| Success criteria | Filters are factual only (no sort by "danger" or score, DL18); maturity label visible on every card; concepts never mixed into robot results; results update without losing scroll; URL encodes filters (shareable, no personal data) |

```mermaid
journey
  title J03 Browse and search Robotics Universe
  section Find
    Opens Robotics Universe: 4: Daniel
    Filters Cobots and Existing: 5: Daniel
    Narrows by autonomy mode: 4: Daniel
  section Scan
    Reads cards with maturity and last verified: 5: Daniel
    Adds two robots to Compare tray: 4: Daniel
  section Go
    Opens an evidence profile: 5: Daniel
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens catalogue | S02 `/universe` | Static list of published entities with facets: category (15), maturity label, autonomy mode, deployment status, evidence class, use context. Military/security entries are listed (text rows) but tagged "2D only" |
| 2 | Picks a category | `/universe?category=cobots` | Category hub header (intro text, counts with denominator and coverage date). [Proposal] Category hubs are a filtered state of `/universe`, not separate routes |
| 3 | Adds filters | `/universe?category=cobots&maturity=existing&autonomy=task-level` | Client-side filter over a published index; counts update; "Clear all" |
| 4 | Types a query | `/universe?q=spot` | Search over names, aliases, manufacturers; concepts appear only in a separate "Speculative concepts (fictional)" group, off by default as a facet (DL75; spec §2) |
| 5 | Sorts | Sort menu | Name, last verified, deployment-status date. **No sort by capability, autonomy "level" or risk** |
| 6 | Adds to Compare | Card checkbox "Compare" | Compare tray (max 3 desktop / 2 mobile) persists in session storage only |

**Edge and error cases**
- Zero results → suggestions (remove a filter; aliases "Did you mean"); link to "Request coverage" via `/corrections` report form (category "missing robot").
- Entity with status "Status unclear" → card shows that text, not a guess.
- Speculative facet toggled on → concept cards render with the fiction badge and link to `/dreams-nightmares/concepts/[slug]`, never to `/universe/[slug]`.
- Search service error → fall back to the static index with a notice.

**Accessibility notes.** Facets are native checkboxes in fieldsets; result count announced politely; filter chips removable by keyboard; cards have a single link target with the name as accessible name.

**Mobile vs desktop.** Mobile: "Filters" button opens a full-height sheet with "Show N results"; compare tray as a sticky footer bar. Desktop: left facet rail, three-column card grid.

---

### J04 — Reading an evidence profile (sources, last verified, "Demo or deployment?")

| Field | Value |
|---|---|
| Persona | P1 Sam ("is Optimus autonomous?"); P4 Priya (citations) |
| Goal | Get a trustworthy answer on autonomy and status, see how it is known, and when it was last checked |
| Entry points | `/universe/[slug]` from search, Home, D&N "signals today", Academy lessons, case debriefs |
| Modules | `evidence`, `catalogue`, `trust` |
| Success criteria | Autonomy chip and its sources reachable within one interaction (IA test); last-verified date in header, per claim and per source; "Due for re-verification" shown rather than hidden; no composite score anywhere |

```mermaid
journey
  title J04 Reading an evidence profile
  section Header
    Sees maturity label and last verified date: 5: Sam
    Reads non-affiliation notice: 3: Sam
  section At a glance
    Reads autonomy chip per context: 5: Sam
    Expands evidence mix: 4: Sam
  section Depth
    Opens Demo or deployment section: 5: Sam
    Opens sources panel and verbatim quote: 5: Priya
    Checks version history: 4: Priya
  section Next
    Takes a three-question check: 4: Sam
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens profile | S03 `/universe/[slug]` | Rendered from the latest immutable `profile_versions` row via a published-only view. Header: name, developer, category, maturity label (text + icon), deployment status with date, **Profile last verified [date]**, non-affiliation notice |
| 2 | Reads At a glance | S03 | Four text facts: autonomy mode by context, human role, deployment status, evidence mix ("12 claims: 2 IV, 8 MD, 2 PR") |
| 3 | Expands autonomy chip | S03 inline disclosure | Shows the six-step scale position per context, flags (Teleoperation reported, Contested, Editorial inference, Demonstration only), the verbatim human-role quote and its source |
| 4 | Opens "Demo or deployment?" | `#demo-or-deployment` (attribute 5) | Two columns: Demonstrated (with context lab / demo / pilot / deployment and evidence class) vs Claimed; "Target" items separate; marketing terms flagged |
| 5 | Reads the 11 attributes | S03 | In client order; Specifications block between 5 and 6; empty states as text ("Not publicly documented"; "No limitations publicly documented. This does not mean none exist.") |
| 6 | Opens sources | Sources panel `?panel=sources` | Grouped by evidence class; publisher, title, published and retrieved dates, fetch mode ("read in full" / "seen as search summary only"), archived copy, verbatim quote per claim; syndicated copies grouped under one origin |
| 7 | Checks history | `?version=[n]` | Read-only historical render with banner "This is what the page said on [date]"; diff summary of changed claims |
| 8 | Related | S03 Related region | D&N pieces citing it as a "signal today" (fiction-labelled if concepts); case studies; lessons; Connections neighbours |
| 9 | Retrieval check | Inline 3-item check (practice) | Practice items only; feedback links to claims; prompt "Create an account to save progress" (J02) after the answer, not before |

**Edge and error cases**
- Claim past its re-verification interval → "Due for re-verification" chip beside the claim and the header date; Observatory signal.
- Open conflict → both values with sources and dates, never averaged ("Two pages give different payloads").
- Low-confidence claim → shown only with "Unverified" label, or omitted.
- Incident claim involving injury → content note before the detail.
- Entity flagged `sensitive_system_no_3d` → no "View in 3D" control; line "Shown in 2D by policy" (J05).
- Defence variant (e.g. X10D) → text-only sub-entry under the civilian profile.
- Learning lenses (signed-in, unlocked) add annotations but **never** gate the 11 attributes (DL35).

**Accessibility notes.** Plain-language summary first; glossary links for terms; disclosure widgets use `button` + `aria-expanded`; evidence tags have text, not colour only; tables have headers; sources panel is a non-modal dialog that returns focus.

**Mobile vs desktop.** Mobile: sticky mini-header (name + maturity + last verified); attributes as an accordion with a jump menu; sources as a bottom sheet. Desktop: two-column layout with a sticky in-page table of contents and a docked sources panel.

---

### J05 — Exploring a real robot in 3D, the 2D fallback, and 2D-only systems

| Field | Value |
|---|---|
| Persona | P2a Aisha (3D); P1 Sam on a low-end phone (fallback); P7 Lena viewing a security robot (2D-only) |
| Goal | Inspect a civilian robot's documented components and demonstrated capabilities in 3D, or get the same information in 2D |
| Entry points | "View in 3D" control in the S03 media region |
| Modules | `assets`, `evidence` |
| Success criteria | Every hotspot has an HTML equivalent; non-drag controls; reduced motion honoured; illustrative motion only for demonstrated capabilities with caption; fidelity and licence label visible; military/security entities never show a 3D control |

```mermaid
flowchart TD
  P["S03 evidence profile"] --> Q{"Entity flag sensitive_system_no_3d?"}
  Q -->|"yes"| N["No 3D control rendered.<br/>Line: 'Shown in 2D by policy'.<br/>2D diagrams with full text alternatives"]
  Q -->|"no"| R{"Cleared asset_3d with complete licence record?"}
  R -->|"no"| T["2D media only (licensed photo, diagram)"]
  R -->|"yes"| S{"Device check: WebGL2, memory, Save-Data,<br/>user setting '2D by default'"}
  S -->|"fails or 2D preferred"| F["2D annotated view + 'Try 3D anyway' (if WebGL2 present)"]
  S -->|"passes"| V["User selects View in 3D: S04 viewer loads GLB (Draco/Meshopt/KTX2)"]
  V --> M1["Explore: orbit, zoom, reset, preset views"]
  V --> M2["Anatomy: hotspots = published claims only"]
  V --> M3["Capability: demonstrated motions, captioned;<br/>safety and oversight layer"]
  V -->|"load error or context lost"| F
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Selects "View in 3D" | S04 `/universe/[slug]?view=3d` | Lazy-loads `packages/viewer3d`; progress indicator with size ("4.2 MB"); fidelity label ("Genuine model" or "Illustrative asset: earlier Skydio X2, not X10") and licence/attribution from `asset_licences` |
| 2 | Explore mode | S04 | On-screen rotate, zoom, reset buttons (keyboard: arrows, +/-, R); preset views; no auto-rotate under reduced motion |
| 3 | Anatomy mode | S04 + hotspot panel | Hotspot list mirrors 3D hotspots; each opens the claim with evidence tag; undocumented parts have no labels |
| 4 | Capability mode | S04 | Plays pre-authored motion only for **demonstrated** capabilities; caption "Illustrative motion, not recorded behaviour" + claim context; play/pause/step; safety and oversight hotspots (stops, controllers) and a human-role caption |
| 5 | Exits | "Back to 2D" | Returns focus to the 3D control; scroll position kept |

**Edge and error cases**
- Spot (civil platform with policing use) → 3D shows commercial configuration only; policing covered in text and 2D.
- WebGL context lost / asset 404 → automatic switch to 2D with message "3D isn't available right now; everything shown in 3D is also below".
- Slow network → user can cancel loading; no auto-download on cellular when Save-Data is set.
- Claimed-only capability → appears in the hotspot list as "Claimed", never animated.
- Asset licence revoked or under review → asset hidden on next publish; 2D shown.

**Accessibility notes.** WCAG 2.5.7 (non-drag alternatives), 2.5.8 (24 px targets), 2.4.11 (focus not obscured by panels), 2.3.3 (reduced motion: animations replaced by key-frame stills with text). Canvas has a text alternative summarising the view; hotspot list is the primary keyboard path.

**Mobile vs desktop.** Mobile: viewer opens full-screen with a bottom control bar and hotspot bottom sheet; 2D is the default on devices failing the check. Desktop: inline viewer in the media region with docked hotspot panel.

---

### J06 — Comparing robots

| Field | Value |
|---|---|
| Persona | P6 Daniel (FR3 vs UR5e); P7 Lena |
| Goal | Line up safety mechanisms, limitations, uncertainties and evidence mix attribute by attribute |
| Entry points | Compare tray from J03; "Compare with…" on S03 |
| Modules | `evidence`, `catalogue` |
| Success criteria | Attribute rows align; no aggregate score, winner or ranking; differences in evidence class visible; maturity labels shown per column |

```mermaid
journey
  title J06 Comparing robots
  section Select
    Adds FR3 and UR5e to tray: 4: Daniel
    Opens Compare: 4: Daniel
  section Read
    Reads safety mechanisms row by row: 5: Daniel
    Toggles show differences only: 4: Daniel
    Opens a claim source from a cell: 4: Daniel
  section Continue
    Opens one profile in full: 4: Daniel
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens Compare | S05 `/universe/compare?ids=franka-fr3,ur5e` | Reads current published versions; columns with header (name, maturity, last verified) |
| 2 | Reads rows | S05 | 11 attributes + Specifications; each cell shows value + evidence tag; "Not publicly documented" explicit |
| 3 | Filters rows | "Show differences only" toggle | Hides identical rows; never hides limitations or uncertainties rows |
| 4 | Opens source | Cell disclosure | Quote and source in a popover/bottom sheet |
| 5 | Changes selection | "Replace" per column | Search-in-place picker |

**Edge and error cases**
- One entity is 2D-only → compare works identically (no 3D in Compare at all).
- Comparing across categories (e.g. a drone and a cobot) → allowed, with a note that some attributes are not comparable.
- More than 3 ids in URL → first 3 used with notice; invalid slug → column shows "Not found" with picker.
- Concept slug in `ids` → rejected; concepts cannot enter Compare (DL75).

**Accessibility notes.** Real `<table>` with row and column headers; sticky headers do not obscure focus; differences conveyed by text ("Differs") not colour.

**Mobile vs desktop.** Mobile: max 2 columns, horizontal swipe with sticky first column (attribute names), or a "stacked" mode per attribute. Desktop: up to 3 columns.

---

### J07 — Exploring the Connections graph

| Field | Value |
|---|---|
| Persona | P4 Priya; P6 Daniel (which robots run a given foundation model) |
| Goal | See how robots, capabilities, AI models and organisations relate, with each edge backed by claims |
| Entry points | Universe sub-nav "Connections"; "Connections neighbours" on S03 |
| Modules | `connections` |
| Success criteria | Every edge opens its supporting claims; claimed/target-only edges dashed with text legend; list/tree view always available; layouts precomputed (no physics on phones) |

```mermaid
journey
  title J07 Exploring the Connections graph
  section Enter
    Opens Connections from a profile: 4: Priya
    Graph focuses on the robot node: 4: Priya
  section Explore
    Selects AI model node GR00T: 5: Priya
    Sees robots that run it: 5: Priya
    Opens an edge to see its claims: 4: Priya
  section Switch
    Switches to list view: 4: Priya
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens | S06 `/universe/connections?focus=unitree-g1` | Precomputed layout from `capability_nodes`/`capability_edges`/`robot_capabilities`; focus node centred; one-hop neighbourhood shown |
| 2 | Selects node | S06 side panel | Node summary with maturity label; "Open profile" |
| 3 | Selects edge | S06 side panel | Edge type (runs_on, variant_of, prerequisite, related) and supporting claims; dashed if only Claimed/Target |
| 4 | Filters | Node-type and maturity filters | Hides node types; legend in text |
| 5 | List view | `?layout=list` | Tree/list of the same neighbourhood with expandable relations |

**Edge and error cases**
- Very large neighbourhood → cap at N nodes with "Show more" in list view.
- Node without published claims → not drawn (no edges without claims).
- Concepts are not graph nodes in the MVP [Proposal]; D&N links out to profiles instead.

**Accessibility notes.** Graph canvas has an equivalent list view which is the keyboard path; zoom/pan buttons; focus ring on selected node; no motion under reduced motion.

**Mobile vs desktop.** Mobile defaults to list view; graph opt-in full-screen. Desktop defaults to graph with list toggle.

---

### J08 — Dreams & Nightmares: browsing concepts

| Field | Value |
|---|---|
| Persona | P2a Aisha; P1 Sam |
| Goal | Understand the module's purpose and find a concept or futures piece, always knowing what is fictional |
| Entry points | Header nav "Dreams & Nightmares"; `/future-robotics` (redirects to `/dreams-nightmares`, DL87); Home feature; profile "signals today" back-links |
| Modules | `futures` |
| Success criteria | Fiction banner on first visit, then collapsed but never gone; every subsection one click from the hub; every concept card fiction-badged; Nightmare cards show mitigation count and first safeguard actor; no alarm colours |

```mermaid
journey
  title J08 Browsing Dreams and Nightmares
  section Hub
    Arrives via Future Robotics alias: 3: Aisha
    Reads central message and fiction banner: 4: Aisha
    Sees six concept tiles with fiction badges: 5: Aisha
  section Subsections
    Opens Dreams and reads constraints line: 4: Aisha
    Opens Nightmares and sees safeguards count: 4: Aisha
    Opens Technology Foundations: 4: Aisha
  section Choose
    Opens CHRYSALIS concept profile: 5: Aisha
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Arrives | S07 `/dreams-nightmares` (alias `/future-robotics` → 308) | Central message ("Every technological dream carries responsibilities. Every potential nightmare deserves preparation."); module tagline; banner "Speculative concepts on these pages are fictional. Real research is labelled and sourced." — full on first visit, then one line (state in local storage, no account needed) |
| 2 | Sub-nav | D&N sub-nav (6 items) | Dreams · Nightmares · Dual-Use Technologies · Future Case Studies · Technology Foundations · Human Safeguards; utility link "How we label futures and concepts" |
| 3 | Concept tiles | S07 | Six tiles; CHRYSALIS and DRAGONFLY marked "Interactive 3D"; SWARM "3D (civil configuration)"; others "Profile" |
| 4 | Dreams | S08 `/dreams-nightmares/dreams` | DREAM perspectives + Dream-valence articles; each card shows "What could go wrong, and who is left out?" line |
| 5 | Nightmares | S09 `/dreams-nightmares/nightmares` | NIGHTMARE perspectives + Nightmare articles; card shows mitigation count and first named actor; content-note icon where set. Reading earns nothing |
| 6 | Dual-Use | S10 `/dreams-nightmares/dual-use` | DUAL-USE perspectives + Mixed pieces; dual-use explainer |
| 7 | Foundations | S12 `/dreams-nightmares/foundations` | Per concept, real research and catalogue links grouped by tier; each link shows maturity and evidence class; concept side labelled fictional |
| 8 | Safeguards | S13 `/dreams-nightmares/safeguards` | Cross-concept index filterable by actor; each tagged "Exists today" (sourced) or "Fictional design proposal" |
| 9 | Opens concept | S14 `/dreams-nightmares/concepts/chrysalis` | J09 |

**Edge and error cases**
- Futures article selected → needs an article detail route; none exists in the conventions → **[PROPOSED ROUTE: `/dreams-nightmares/articles/[slug]`]**.
- A concept's linked foundation claim was deprecated → concept shows "Under review" notice on the affected element (Research Engine change event flags it).
- Brief-profile concepts (HUMMINGBIRD, ABYSS, GUARDIAN) → no challenge entry; "Challenge coming later" not shown as a locked tease [Proposal].

**Accessibility notes.** Sub-nav is a `nav` with `aria-current`; Dream/Nightmare/Mixed valence as text + icon, not red/green; banner not dismissible on first visit but does not trap focus.

**Mobile vs desktop.** Mobile: sub-nav as a horizontally scrolling tab strip under the module header; tiles single column. Desktop: sub-nav row; 3×2 tile grid.

---

### J09 — CHRYSALIS 3D with configuration animation

| Field | Value |
|---|---|
| Persona | P2a Aisha; P4 Priya |
| Goal | Explore the fully developed CHRYSALIS concept in 3D, watch the capsule-to-walker transformation, and separate real foundations from fiction |
| Entry points | S07 tile; Dreams/Nightmares cards; Foundations links |
| Modules | `futures`, `assets` |
| Success criteria | Fiction frame and in-canvas watermark always visible; every hotspot is a tiered element (no element, no hotspot); animation captioned; reduced-motion alternative is a key-frame sequence with text; challenge entry visible |

```mermaid
flowchart TD
  A["S14 /dreams-nightmares/concepts/chrysalis<br/>Fiction header + premise (FICTIONAL)"] --> B["Visual stage: hero illustration (2D)<br/>caption + provenance label"]
  B --> C{"Open interactive 3D?"}
  C -->|"no / device fails"| D["2D annotated illustrations:<br/>capsule, mid-unfold, walker + text"]
  C -->|"yes"| E["S15 concept viewer: hatched fiction frame,<br/>watermark in canvas, 'About this model'"]
  E --> F["Configuration control:<br/>Capsule / Unfolding / Walker / Rolling"]
  F -->|"reduced motion"| G["Key-frame sequence with text per step"]
  F -->|"motion allowed"| H["Animated transition with play / pause / step / scrub;<br/>caption 'Illustrative animation of a fictional concept'"]
  E --> I["Hotspots: shell segments RDC, limbs RDC,<br/>feet RDC, power module HE, indicator FIC, authorisation FIC"]
  I --> J["Element card: tier chip, source, 'projected from'"]
  E --> K["Perspective switch (synced): DREAM / NIGHTMARE / DUAL-USE"]
  K -->|"NIGHTMARE"| L["Risk/failure/safeguard hotspots;<br/>'jammed leg' failure state (mechanical, no people)"]
  A --> M["Challenge entry: start seven-stage challenge (J11)"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens profile | S14 `/dreams-nightmares/concepts/chrysalis` | Fiction banner sticky; label bar (futures class per perspective, valence "Mixed", tier legend); summary ≤ 60 words |
| 2 | Opens 3D | S15 `?view=3d` | Device check as J05; concept viewer frame distinct from real-robot viewer (palette, hatched border); watermark rendered in-scene |
| 3 | Plays transformation | Configuration control | Deterministic pre-authored clip; play/pause/step/scrub; caption always visible |
| 4 | Focuses a hotspot | Element card (side panel) | Tier chip (RTF/RDC/ED/HE/FIC), source link (non-fiction), "projected from" line; synced science panel (e.g. "Why self-folding is one-time today") |
| 5 | Switches perspective | DREAM · NIGHTMARE · DUAL-USE | Changes annotation layer, hotspot subset, panels and backdrop mood; **model unchanged** except the documented NIGHTMARE failure state; state announced (`aria-live`) |
| 6 | Reads "About this model" | Dialog | Fictional; who made it; AI involvement; tools; date; licence; what animations do and do not represent |
| 7 | Continues | Element table, Foundations, Safeguards, Challenge entry | As spec §6.1 |

**Edge and error cases**
- Asset withdrawn after review → 2D illustrations only with notice.
- Shared screenshot → watermark and frame survive capture; share card has labels burned in.
- Element whose source failed re-verification → element shows "Source under review" and is excluded from challenge items until fixed.

**Accessibility notes.** Configuration control is a radio group; animation never auto-plays; 2.3.3 honoured; hotspot list mirrors canvas; all science panels are HTML.

**Mobile vs desktop.** Mobile: 3D full-screen with configuration control as a bottom segmented bar and element cards as bottom sheets; perspective switch sticky below the compact fiction banner. Desktop: viewer left, docked element/science panel right.

---

### J10 — DRAGONFLY Dream/Nightmare view switch with content note

| Field | Value |
|---|---|
| Persona | P1 Sam; P4 Tom (policy) |
| Goal | Compare DREAM and NIGHTMARE perspectives on the same DRAGONFLY model and foundations (the first-release Dream/Nightmare comparison, DL89) |
| Entry points | S07 tile; Nightmares card; Project Dragonfly debrief "Go further" |
| Modules | `futures`, `assets` |
| Success criteria | NIGHTMARE view preceded by an informational content note with a real skip route; the model never changes or gains parts in NIGHTMARE; misuse at capability class, motive, consequence and governance only; mitigations box with actors; DUAL-USE side by side |

```mermaid
flowchart TD
  A["S14 /dreams-nightmares/concepts/dragonfly<br/>DREAM view by default"] --> B["3D on tethered test stand (fiction frame, watermark)"]
  B --> C["User selects NIGHTMARE"]
  C --> D{"Content note acknowledged this session?"}
  D -->|"no"| E["Content note dialog:<br/>topic, what it does NOT contain, support link<br/>Buttons: Continue to NIGHTMARE view / Read summary / Stay on DREAM"]
  E -->|"Continue"| F["NIGHTMARE annotations: privacy, governance lag,<br/>accountability, misinformation; mitigations box with actors"]
  E -->|"Read summary"| G["Short text summary of NIGHTMARE themes, no imagery"]
  E -->|"Stay on DREAM"| A
  D -->|"yes"| F
  F --> H["Compare mode: DREAM / NIGHTMARE side by side (same model and foundations)"]
  F --> I["DUAL-USE view: shared foundation -> beneficial and harmful use table"]
  F --> J["Go further: Project Dragonfly case (J12)"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens profile | S14 `/dreams-nightmares/concepts/dragonfly` | DREAM perspective by default; hazard-sensitivity notice in header ("Includes a NIGHTMARE perspective on privacy and public safety"); `?perspective=dream` |
| 2 | Opens 3D | S15 | Tethered stand visible; wing-beat/hover cycle captioned; sensor-field envelope abstract, no numbers, never directed at a person, vehicle or venue |
| 3 | Selects NIGHTMARE | Perspective switch → content note | Note is informational (topic; "no violence is depicted and nothing describes how harm could be done"; support signposting); three real choices |
| 4 | Continues | `?perspective=nightmare` | Same model; hotspots switch to risk, failure, safeguard sets; panels: covert surveillance and privacy, attributed public debate (both positions), governance lag, accountability gaps, misinformation; mitigations box with type, actor, reference; "What you can do" |
| 5 | Compares | `?perspective=compare` [Proposal] | Two synced panes (desktop) over one model instance with toggled annotation layers |
| 6 | Dual-Use | `?perspective=dual-use` | Shared foundations table; funding overlap stated factually |

**Edge and error cases**
- Reduced motion → no wing-beat animation; key frames with text.
- User skips NIGHTMARE → nothing is locked; challenge/case still available; no penalty.
- Anonymous user → can view all perspectives (publicly readable, policy-level content) [Proposal; see Decisions].
- Viewer prohibited content regression (e.g. a new asset version) → blocked at publish by asset review (J20), never at runtime.

**Accessibility notes.** Content note is a modal dialog with focus trap and Escape = "Stay on DREAM"; perspective tabs follow the ARIA tabs pattern; compare mode has a single-column fallback.

**Mobile vs desktop.** Mobile: no side-by-side; "Compare" becomes a toggle that flips annotation layers with a persistent "Now showing: NIGHTMARE" label. Desktop: side-by-side compare panes.

---

### J11 — Completing a D&N seven-stage challenge (CHRYSALIS)

| Field | Value |
|---|---|
| Persona | P2a Aisha; P4 Priya |
| Goal | Work through Discover → Foundations → Dream → Nightmare → Safeguards → Governance → Assessment and receive six-dimension feedback |
| Entry points | Challenge entry on S14; Future Case Studies list S11 |
| Modules | `cases`, `futures`, `academy` |
| Preconditions | Anonymous play allowed without saved evidence; saving requires J02 |
| Success criteria | Every decision stage offers "gather more information or escalate"; consequences, not "wrong answer" penalties; no timer; step log; exit and resume; debrief shows six dimensions (no composite) and roll-up to five competencies; R7 balanced reasoning applied server-side |

```mermaid
flowchart TD
  S0["S16 /dreams-nightmares/concepts/chrysalis/challenge<br/>Intro: objectives, ~30-45 min, fiction header"] --> A{"Signed in?"}
  A -->|"no"| A1["Play as guest: neutral age screen first,<br/>then anonymous session; evidence saved only with an account"]
  A -->|"yes"| S1
  A1 --> S1["Stage 1 Discover: explore (3D or 2D), tier-sort elements + confidence"]
  S1 --> S2["Stage 2 Foundations: match HE to RDC/ED, pick decisive gap"]
  S2 --> S3["Stage 3 Dream (decision): applications, beneficiaries, who is left out, constraints"]
  S3 --> S4["Stage 4 Nightmare (decision): risk categories, stakeholders, info-hazard judgement item"]
  S4 --> S5["Stage 5 Safeguards (decision): select and rank by type and actor, residual risk"]
  S5 --> S6["Stage 6 Governance (decision): recommendation incl. gather more info / escalate, reasons"]
  S6 --> S7["Stage 7 Assessment: held-out items, balanced-summary task, confidence"]
  S7 --> D["Debrief: six dimensions with evidence, R7, roll-up to five competencies,<br/>exemplar path, AREA reflection"]
  D --> R["Spaced re-check scheduled (>= 7 days) before any level or achievement"]
  D -->|"guest"| J02["Prompt: create account to keep this evidence (J02)"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Starts | S16 intro | Creates `case_study_attempts` row (template `dn_seven_stage`, `concept_id`); stage header label "Fictional concept: SPECULATIVE CONCEPT — FICTIONAL" |
| 2 | Each stage | S16 stage view `?stage=n` | Situation, information available and not known, structured inputs; optional free text (formative only) |
| 3 | Submits stage | Server action | Stores `case_study_responses`; returns deterministic consequence and feedback; no score shown mid-challenge except stage feedback text [Proposal] |
| 4 | Uses step log | Step log drawer | Pause, step back to read (answers locked once submitted), resume |
| 5 | Exits | "Save and exit" | Resume card on Home / Profile (signed-in); guests resume within the same device session only |
| 6 | Stage 7 | Held-out items | Drawn at random from the concept's item bank; randomised option order; attempt limits per period |
| 7 | Debrief | S16 `?stage=debrief` | Six client dimensions as levels with evidence; R1–R7 criterion feedback; caps explained ("capped at Developing: only harms were selected"); "Conclusion is never penalised"; fact vs fiction table; Go further |

**Edge and error cases**
- Network loss mid-stage → inputs kept locally; submit retried; never scored offline.
- Item bank exhausted within the attempt-limit period → "Come back after [date] for the assessment"; stages 1–6 still playable as practice.
- Fear-only or benefit-only selections → R7 and R6 capped at Developing (server rule), with explanation.
- Guest declines sign-up → debrief remains visible this session; evidence discarded on session end; nothing else lost.
- Content changed (new case version) during an attempt → attempt pinned to its version; next attempt uses the new one.

**Accessibility notes.** Each stage is a form with fieldsets and legends; drag-to-sort tier tasks have a select-based alternative (2.5.7); no timers; progress indicator "Stage 3 of 7"; step log is the screen-reader-friendly transcript.

**Mobile vs desktop.** Mobile: single column; context (situation, info) collapses above inputs; step log as a bottom sheet; 3D in stage 1 opens full-screen. Desktop: two columns (context left, inputs right), docked step log.

---

### J12 — Completing the Project Dragonfly case study (content note, skip route, debrief)

| Field | Value |
|---|---|
| Persona | P4 Tom (public policy); P7 Lena |
| Goal | Learn how human prevention systems, not surveillance technology, prevent targeted violence; reach a balanced governance recommendation |
| Entry points | Future Case Studies S11; Case library S17; DRAGONFLY profile "Go further" |
| Route | `/case-studies/project-dragonfly` (S18 case player; slug proposed). Breadcrumb: Dreams & Nightmares › Future Case Studies › Project Dragonfly |
| Modules | `cases`, `futures` |
| Preconditions | [Proposal] Signed-in, age-screened `learner` required to **start**; the overview, content note and summary are public (see Decisions) |
| Success criteria | Content note before stage 1 with Start / Read summary first / Skip; skip route to an equivalent case never blocks rank progression; support link in the header of every stage; text and 2D only (no 3D in the case); harm never depicted as executed; debrief ends with a calming close and signposting |

```mermaid
flowchart TD
  A["S18 /case-studies/project-dragonfly overview<br/>'Fictional case study: people, places and organisations are invented'"] --> B{"Signed in (18+ screened)?"}
  B -->|"no"| B1["Sign in or create account (J02); summary readable"]
  B -->|"yes"| C["Content note: topic, what is not included, ~40-60 min, pause any time, support link"]
  C -->|"Start"| S1["Stage 1 Journalist: tier-sort 8 statements; print, separate, or hold"]
  C -->|"Read summary first"| SUM["Plain summary, then back to the choice"]
  C -->|"Skip"| SK["Skip route: alternative case<br/>(e.g. 'Unidentified drone over a public event' or CHRYSALIS challenge)<br/>equivalent competency evidence"]
  SUM --> C
  S1 --> S2["Stage 2 Researcher briefing: gaps; info-hazard item"]
  S2 --> S3["Stage 3 Ethics committee (decision)"]
  S3 --> S4["Stage 4 Venue safety lead (decision): signal vs noise; escalate via reporting route"]
  S4 --> S5["Stage 5 DPIA panel (decision): necessity, proportionality"]
  S5 --> S6["Stage 6 Technology panel (decision): governance package; resolution revealed first"]
  S6 --> S7["Stage 7 Knowledge assessment + balanced summary"]
  S7 --> D["Debrief: what worked; your path vs exemplar; fact and fiction table;<br/>rubric incl. R7; AREA reflection; calming close; support; Go further"]
  S1 & S2 & S3 & S4 & S5 & S6 -->|"Exit any stage"| X["Progress saved; support link; resume later"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens overview | S18 `/case-studies/project-dragonfly` | Objectives LO1–LO6; source basis "Fictionalised"; adult audience note; "confers no professional competence" line |
| 2 | Reads content note | S18 content-note state | Sample wording from the design doc; vetted support list (maintained by editorial lead; **not yet compiled**) |
| 3 | Chooses Skip | S18 → alternative case | Records `skip_route_taken` on the attempt (for the Foresight Architect alternative route) — no penalty, no nagging |
| 4 | Plays stages 1–6 | S18 `?stage=n` | Header on every stage: fiction line + "Support" link + "Exit"; 2D non-photoreal illustrations only; "Real-world note" boxes visually separated and labelled REAL with sources |
| 5 | Stage 7 | Held-out items | As J11 |
| 6 | Debrief | S18 `?stage=debrief` | Seven debrief parts (design doc §10); Go further links to the DRAGONFLY 3D profile (J10) |

**Edge and error cases**
- User exits after the content note and never returns → no reminders unless opted in; no loss messaging.
- User reports distress via "Report an issue" → routes to editors privately (J17 category "content concern"); support links shown immediately.
- Alternative case also unwanted → user can continue other paths; rank still achievable through other cases (CPF: three case studies across themes for rank 4).
- Any request to show 3D inside the case → by design none; links out only.

**Accessibility notes.** Content note readable by screen readers before any case content; no time pressure; consistent "Support" and "Exit" positions; illustrations have alt text describing non-violent scenes.

**Mobile vs desktop.** Same as J11; on mobile the support link is in the sticky stage header, not hidden in a menu.

---

### J13 — Taking a quiz with a spaced re-check

| Field | Value |
|---|---|
| Persona | P4 Priya |
| Goal | Pass a retrieval quiz, then confirm the level with a re-check at least 7 days later |
| Entry points | Lesson end in `/academy/paths/[slug]`; Profile "Due re-checks"; opt-in reminder email |
| Modules | `academy` |
| Success criteria | Practice items unlimited with feedback; level evidence only from held-out items; re-check on fresh items ≥ 7 days later; failing a re-check triggers a "refresh" suggestion, never a downgrade or loss message; reminders off by default |

```mermaid
journey
  title J13 Quiz with spaced re-check
  section First pass
    Finishes lesson and starts quiz: 4: Priya
    Answers with confidence ratings: 4: Priya
    Reads feedback linked to claims: 5: Priya
  section Wait
    Sees re-check available from date: 3: Priya
  section Re-check
    Opens due re-check from Profile: 4: Priya
    Passes on fresh held-out items: 5: Priya
    Level confirmed: 5: Priya
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Starts quiz | S21 `/academy/quiz/[id]` | 2–5 items; practice or held-out set indicated ("This check counts towards Recognise in Evidence assessment") |
| 2 | Answers | S21 | Confidence rating per item (calibration KPI); server scores on submit |
| 3 | Feedback | S21 result state | Why each answer is right or wrong with claim links; criteria met shown as text; `retrieval_schedule` row created for ≥ 7 days |
| 4 | Waits | Profile "Due re-checks" | Shows "Available from [date]"; no countdown pressure |
| 5 | Re-check | `/academy/quiz/[recheck-id]` | Fresh held-out items; on pass, server writes `competency_evidence` and confirms level (J14) |
| 6 | Optional 30-day check | Same | Feeds retention KPI only |

**Edge and error cases**
- Anonymous quiz → practice feedback only; "Create an account to count this" after feedback.
- Re-check failed → "Refresh suggested" with links to lessons; another re-check available later; confirmed levels never revoked.
- Attempt limit reached → next attempt date shown.
- Offline → quiz cannot be submitted; answers kept locally until reconnect.

**Accessibility notes.** Radio/checkbox items with fieldsets; confidence as labelled radio group; result summary announced; no timers.

**Mobile vs desktop.** One item per screen on mobile with "Next"; all items on one page on desktop.

---

### J14 — Earning a level, badge or special achievement

| Field | Value |
|---|---|
| Persona | P2a Aisha; P4 Priya |
| Goal | Understand what was earned, why, and what is next, without points, streaks or comparisons |
| Entry points | Result of J13 re-check; J11/J12 debrief after re-check; Profile |
| Modules | `academy`, `profile` |
| Success criteria | Award written only server-side after criteria + spaced re-check; display "Level n · Name" with "reflects learning on RobotID, not a professional qualification"; badge shown with stage ("Sensing & Perception · Apply"); special achievements shown separately with subtitle "Dreams & Nightmares achievement"; lenses described informationally |

```mermaid
flowchart TD
  E["Server: criteria met + re-check passed"] --> W["Write competency_evidence, user_progress,<br/>user_badges / user_special_achievements (RLS: server only)"]
  W --> N["In-app notice on next visit (no push, no email unless opted in)"]
  N --> R["Rank: 'Level 2 · Robotics Analyst' + qualification disclaimer + unmet criteria for next level"]
  N --> B["Core badge: 'Evidence & Claims · Apply' + evidence list + lens unlocked ('You are ready for the Evidence lens')"]
  N --> S["Special achievement: 'Lantern' + 'Dreams & Nightmares achievement' + plain description; no lens, no rank effect"]
  R & B & S --> P["/profile and /academy/achievements"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Sees notice | Any page (inline banner) | Calm, informational; dismissible; no confetti by default (reduced motion respected either way) [Proposal] |
| 2 | Opens award | S24 `/profile?tab=progress` or `?tab=badges` | Criteria, the learner's evidence items (attempts, rubric levels), date confirmed |
| 3 | Reads next steps | S24 | Next rank shown as **unmet criteria**, not points ("Apply in Safety awareness: 1 rubric-scored case needed") |
| 4 | Turns on lens | S24 `?tab=lenses` | Toggle lens on/off; lens adds annotations, never gates safety info |
| 5 | Browses catalogue | S22 `/academy/achievements` | All ranks, core badges and special achievements with criteria and evidence required |

**Edge and error cases**
- Criteria met but re-check pending → "Pending re-check from [date]" (not "almost earned!").
- [Stage 1 reconciliation — proposed] All six special achievements are earnable with first-release content (CHRYSALIS challenge + Project Dragonfly); criteria in the single authoritative table in competency_and_progression_framework.md (internal). Thresholds rise as more concepts are fully developed; no locked teasers (SM-11).
- Foresight Architect via skip route → at launch the only other D&N challenge is CHRYSALIS, which is already the second required challenge, so a learner who skips Dragonfly cannot earn Foresight Architect until a third D&N challenge exists (open decision; achievements never gate progression, DL82).
- Scoring rule version changes → existing awards persist; re-score audit only.

**Accessibility notes.** Badge imagery decorative with text labels; no animation requirement; award notices via `role="status"`.

**Mobile vs desktop.** Identical content; badges as a list on mobile, grid on desktop.

---

### J15 — Reviewing private progress; data export and delete

| Field | Value |
|---|---|
| Persona | P4 Priya |
| Goal | See own competencies, rank, badges, notes; export data; delete the account; request erasure; object to analytics; make a data-protection complaint |
| Entry points | Account menu → Profile; `/profile` |
| Modules | `profile`, `auth` |
| Success criteria | Profile visible only to its owner (RLS; no public URL, avatar, bio or username); export is complete and machine-readable; deletion is confirmed, explained and irreversible after a stated window; pages are dynamic and never cached by the service worker |

```mermaid
flowchart TD
  P["S24 /profile (owner only)"] --> T1["Progress: five dimension levels + evidence; rank; private overall score (optional, collapsed)"]
  P --> T2["Badges and achievements (separate rows)"]
  P --> T3["Lenses"]
  P --> T4["Saved items and private notes"]
  P --> T5["Settings: reduced motion, 2D by default, text size, reminders opt-in, analytics opt-out"]
  P --> T6["Data and privacy"]
  T6 --> X["Export my data: request -> Edge Function builds JSON -> download link (signed, 24 h)"]
  T6 --> DEL["Delete my account"]
  DEL --> C1["Explain what is deleted and what is retained (aggregate, non-identifying)"]
  C1 --> C2["Re-authenticate (magic link / one-time code)"]
  C2 --> C3["Type DELETE to confirm"]
  C3 --> C4["Status pending_deletion; signed out; hard delete after 14-day grace window unless the user signs in; confirmation email"]
  T6 --> ER["Request erasure (explicit Art. 17 request): reference shown; completed within one month; signing in does not cancel"]
  T6 --> CP["Make a data-protection complaint: form (also at /privacy#complaint); reference shown as acknowledgement"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens Profile | S24 `/profile?tab=progress` | Five dimensions with levels (Recognise/Apply/Decide/Contribute) and evidence items; D&N evidence listed under core competencies; private overall score collapsed, labelled "private summary, never compared" |
| 2 | Saved and notes | `?tab=saved` | Bookmarks and notes visible only to the author |
| 3 | Settings | `?tab=settings` | Reduced motion (overrides OS both ways), 2D by default, text size, reminder opt-in, learning-gain study opt-in/out, **analytics opt-out** (`user_profiles.analytics_opt_out`; stops events from every device signed in to the account; #DL163) |
| 4 | Export | `?tab=data` → "Export my data" | Async job; JSON (account, consents, attempts, responses, evidence, awards, notes); download link shown in Profile (and emailed if user chose email contact) |
| 5 | Delete | `?tab=data` → "Delete my account" | Explanation, re-auth, typed confirmation; immediate sign-out; `account.users.status = 'pending_deletion'`; data hard-deleted by the daily purge job after the 14-day grace window; signing in during the window cancels (approved 2026-12-10, #DL123; subject to counsel confirmation). The window always ends within one month of the request (#DL165) |
| 6 | Request erasure | `?tab=data` → "Request erasure of my data" | [Revision 2.6, #DL165] For a learner who wants an explicit Art. 17 request handled (for example, specific data, or no grace window): `account.request_erasure()` logs the request with a reference and a due date one month ahead; staff complete it by then (J22 step 6); signing in does not cancel it |
| 7 | Complain | `?tab=data` → "Make a data-protection complaint" (or `/privacy#complaint`, open to visitors without an account) | [Revision 2.6, #DL164; DUAA s.103] Short form: what the complaint is about, optional reply email; `account.submit_dp_complaint()` logs it; the reference is shown at once as the acknowledgement of receipt (and emailed if an address is given); the page states that a response follows without undue delay and that the complainant may then contact the Information Commission |

**Edge and error cases**
- Export while a previous export is pending → show existing job status.
- Deletion during an active attempt → attempt discarded.
- Aggregate analytics and published-content audit trails are not personal data and remain; learning-gain study data already anonymised remains (stated before confirming).
- Underage report against the account → admin flow (J22): once confirmed, the account is deleted immediately, with no grace window and no cancel-by-sign-in (#DL165).

**Accessibility notes.** Tabs follow ARIA pattern; destructive button clearly labelled with consequence; confirmation input has explicit instructions; no reliance on colour for danger state.

**Mobile vs desktop.** Mobile tabs become a section list (drill-in). Desktop horizontal tabs.

---

### J16 — Observatory visit

| Field | Value |
|---|---|
| Persona | P6 Daniel; P7 Lena |
| Goal | See what changed recently, status distribution, governance tracker, coverage and open conflicts, without threat framing |
| Entry points | Header nav; Home "recently verified" |
| Modules | `observatory` |
| Success criteria | Every chart shows denominator, coverage date and the fixed caption; neutral movement language; military systems as text rows filtered off by default; no alert colours, maps or countdowns |

```mermaid
journey
  title J16 Observatory visit
  section Overview
    Opens Observatory: 4: Daniel
    Reads fixed caption about counts: 4: Daniel
  section What changed
    Scans status moves with dates: 5: Daniel
    Opens a changed profile: 4: Daniel
  section Context
    Checks regulation tracker: 4: Lena
    Reviews coverage and gaps: 3: Daniel
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens | S23 `/observatory` | Reads `observatory_snapshots` (materialised); tabs: What changed · Status board · Governance tracker · Coverage and gaps · Open conflicts (`?tab=`) |
| 2 | What changed | `?tab=changes` | Dated list: "moved from Pilot to Commercially available, 2026-03-31, [MD]"; corrections included |
| 3 | Status board | `?tab=status` | Four columns Research / Experimental / Commercial / Operational; "Include military and security systems" toggle off by default (text rows only) |
| 4 | Governance | `?tab=governance` | Instruments with status and last checked date |
| 5 | Coverage | `?tab=coverage` | Profiles per category with denominators; claims due for re-verification |

**Edge and error cases.** Snapshot stale (job failed) → show snapshot date prominently ("Data as of…"); empty tab → explanatory empty state, never "0 threats".

**Accessibility notes.** Every chart has a data table equivalent; captions are text; no colour-only encoding.

**Mobile vs desktop.** Mobile: status board as stacked sections with counts; charts replaced by tables by default. Desktop: four-column board.

---

### J17 — Reporting a correction

| Field | Value |
|---|---|
| Persona | P4 Priya (finds an error) |
| Goal | Tell editors privately that a claim is wrong or outdated, with a source |
| Entry points | "Report an error" on every profile, concept, article and case; footer "Corrections" |
| Modules | `trust`, `studio` |
| Success criteria | User-to-provider only (never visible to other users); works without an account; minimal personal data; acknowledgement; outcome visible in the public corrections log if a correction is made |

```mermaid
journey
  title J17 Reporting a correction
  section Report
    Selects Report an error on a claim: 4: Priya
    Chooses category and adds source URL: 4: Priya
    Submits without account: 4: Priya
  section Follow up
    Sees acknowledgement with reference: 4: Priya
    Later finds correction in public log: 5: Priya
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens form | S31 `/corrections?about=[content-type]:[slug]#report` (content reference only, no personal data in URL) | Prefills the item and, if launched from a claim, the claim ID (from page state, not URL) |
| 2 | Completes | S31 form | Category (factual error, outdated, missing source, missing robot, content concern, accessibility issue, other); description; optional source URL; optional email for follow-up (explicit purpose) |
| 3 | Submits | Server action | Rate-limited; stored for editors only; reference shown; enters `/studio/reviews` as type "Correction report" |
| 4 | Outcome | `/corrections` public log | If accepted: dated correction entry with what changed; no reporter identity |

**Edge and error cases.** Spam → rate limiting and invisible bot checks (no cognitive CAPTCHA); report containing personal data of others → editors redact; content concern about distress → auto-reply includes support signposting.

**Accessibility notes.** Simple form, labels, error summary, no time limit.

**Mobile vs desktop.** Form opens as a full-screen sheet on mobile; dialog or page on desktop.

---

## 4. Editorial Studio journeys

All Studio routes are under `/studio/**`, staff roles only (`editor`, `senior_editor`, `admin`), with MFA required for staff accounts [Proposal]. Role mapping from the IA's staff roles to the conventions' roles is proposed in [screen_map.md](screen_map.md) §6 and listed under Decisions.

### J18 — Research-engine lead → draft claims → review → second approval → publish

| Field | Value |
|---|---|
| Persona | Editor (first reviewer); Senior editor (second approver for sensitive categories) |
| Goal | Turn a discovery lead into published, quote-verified claims in a new immutable profile version |
| Entry points | `/studio/queue` (new lead); `/studio/entities/[id]` review packet; manual research request |
| Modules | `research-engine`, `studio`, `evidence`, `observatory` |
| Success criteria | Research engine (`research_service`) writes only to staging; every claim has a verified quote before review; conflicts stay visible; autonomy sign-off per context; no self-approval; second approver for defence, security, medical and `second_approval_required`; publication creates `profile_versions` + `publication_events`; Observatory updates automatically |

```mermaid
flowchart TD
  L["research_service: discovery_leads -> source_snapshots -> proposed claims (staging)"] --> Q["/studio/queue: lead triage (accept / reject / merge candidate)"]
  Q --> P["/studio/entities/[id]?tab=review: review packet<br/>new, changed, conflicting, stale claims; autonomy checks; missing fields; defence flags"]
  P --> C["Per claim: accept / edit / reject / defer; set rank preferred/normal/deprecated"]
  C --> A["Autonomy sign-off per mode and context; editorial-inference rationale"]
  A --> SUB["Submit for publication"]
  SUB --> AC{"Automated checks: quote verified, 11 attributes present, flags"}
  AC -->|"fail"| P
  AC -->|"pass"| ER["Editorial review by a different editor or senior_editor"]
  ER -->|"changes"| P
  ER -->|"sensitive flag"| PR["Policy review (senior_editor)"]
  ER -->|"no flag"| AP["Approved"]
  PR --> SA["Second approval (another senior_editor): J21"]
  SA --> AP
  AP --> PUB["Publish: immutable profile_version + publication_event; cache revalidated"]
  PUB --> OB["Observatory 'What changed' and corrections log update"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Triage lead | ST02 `/studio/queue` | Lead with URL, budget class, entity match; ambiguous matches go to merge queue |
| 2 | Open review packet | ST03 `/studio/entities/[id]?tab=review` | Generated stage-8 report; claims grouped; quote highlighted in snapshot; conflicts listed |
| 3 | Decide per claim | ST04 `/studio/claims/[id]` (drill-in) | Edits create a new claim revision; rejected claims logged |
| 4 | Autonomy | `/studio/entities/[id]?tab=autonomy` | Rules 1–12 machine-checked; rule 13 policy; per-context chips preview |
| 5 | Editorial sections | `?tab=editorial` | Benefits, misuse, governance, uncertainty with info-hazard checklist |
| 6 | Submit | Submit bar | Runs automated checks; failures listed with links |
| 7 | Review | ST13 `/studio/reviews` | Assigned to another reviewer; author cannot approve own submission |
| 8 | Publish | After approval | Version preview (public render) → Publish → `publication_events`; ST14 `/studio/publication-history` shows it |

**Edge and error cases.** Quote not found in snapshot → claim cannot enter review; source changed hash during review → packet marked stale; reviewer conflict of interest → reassign; rollback → ST14 "Restore previous version" creates a new version (never edits in place) and logs a public correction if facts changed.

**Accessibility notes.** Studio also meets WCAG 2.2 AA (staff may be disabled users); keyboard shortcuts for accept/reject with visible help; diff views not colour-only.

**Mobile vs desktop.** Desktop only (≥ 1024 px); below that a read-only notice.

---

### J19 — Adding a speculative concept with imagery provenance and classification tiers

| Field | Value |
|---|---|
| Persona | Editor (author); Senior editor as editorial lead (creation approval) and second approver |
| Goal | Propose, draft and submit a new concept with tiered elements, three perspectives, safeguards and labelled assets |
| Entry points | `/studio/concepts` → "Propose concept" |
| Modules | `studio`, `futures`, `assets` |
| Success criteria | Creation approval by the named editorial lead before drafting; every element tiered; non-fiction elements sourced; all three perspectives present; Nightmare mitigations box; assets with provenance, AI flag, C2PA status, visible label, likeness and weapon-component checks; always policy review + second approval; external review for first concepts and high sensitivity |

```mermaid
flowchart TD
  P0["/studio/concepts/new: proposal (premise, topics, sensitivity, rationale)"] --> CA{"Creation approval (editorial lead, senior_editor)"}
  CA -->|"rejected"| RJ["Logged; no draft"]
  CA -->|"approved"| D["Draft workspace /studio/concepts/[id]"]
  D --> E1["Elements: text, tier (RTF/RDC/ED/HE/FIC), maturity mapping,<br/>claim_id or source_id (required unless FIC), 3D node name"]
  D --> E2["Perspectives: DREAM (+ who is left out), NIGHTMARE (+ mitigations, What you can do), DUAL-USE (+ who benefits / bears risk)"]
  D --> E3["Science panels (<=200 words, tiered, no figures for fictional elements)"]
  D --> E4["Assets: upload image / GLB -> provenance log, AI flag, tool, IPTC type, C2PA, visible label, likeness and weapon checks"]
  D --> E5["Safeguards: type, actor, exists today vs fictional proposal"]
  E1 & E2 & E3 & E4 & E5 --> AC{"Automated checks"}
  AC -->|"fail"| D
  AC -->|"pass"| ER["Editorial review"] --> PR["Policy review + written uplift test (4 concept prompts)"]
  PR --> SA["Second approval (J21)"]
  SA -->|"first concepts / high sensitivity"| EX["External review record attached"]
  SA -->|"otherwise"| AP["Approved -> Published"]
  EX --> AP
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Proposes | ST08 `/studio/concepts/new` | Proposal form; status `ConceptProposal`; notifies editorial lead |
| 2 | Lead decides | ST13 `/studio/reviews?type=concept-creation` | Approve/reject with rationale; logged (`reviews`) |
| 3 | Drafts elements | ST08 `/studio/concepts/[id]?tab=elements` | Tier picker; source search across `sources`/published `claims`; "projected from" link for HE |
| 4 | Writes perspectives | `?tab=perspectives` | Required-section checklist per perspective; info-hazard checklist inline |
| 5 | Adds assets | `?tab=assets` → ST06 asset detail | Provenance form; label preview on image; for 3D: viewer preview with fiction frame; prohibitions checklist (universal + concept-specific) |
| 6 | Maps hotspots | `?tab=hotspots` | Each hotspot bound to an element; unbound 3D nodes flagged; "No element, no hotspot" enforced |
| 7 | Submits | Submit bar | Checks per IA/spec; routes to EditorialReview → PolicyReview always |

**Edge and error cases.** Element marked [snippet-only, verify] → blocks publication until the source is verified via the research engine; asset resembles a real product → likeness check fails, returns to Draft; Nightmare text says "how" → uplift prompt 3 "yes" returns item to Draft; linked foundation claim later deprecated → concept enters DueForReview.

**Accessibility notes.** Alt text required for every image asset (blocking check); label text required.

**Mobile vs desktop.** Desktop only.

---

### J20 — Licence register check on a 3D asset

| Field | Value |
|---|---|
| Persona | Editor (asset curator) |
| Goal | Clear a real-robot 3D asset (e.g. Unitree G1 from MuJoCo Menagerie) for publication |
| Entry points | `/studio/assets/[id]`; `/studio/licences` |
| Modules | `assets`, `studio` |
| Success criteria | Licence record complete (SPDX, licence-file hash, NOTICE, modifications, trademark notes, fidelity label, reviewer, performance data, 2D fallback, content-policy check); attachment to a `sensitive_system_no_3d` entity impossible; joints preserved as named nodes for illustrative motion |

```mermaid
flowchart TD
  U["Upload GLB or import from source repo"] --> L["/studio/licences: create or link asset_licences record"]
  L --> F["Fields: SPDX id, licence file + hash, NOTICE, modifications,<br/>trademark notes, fidelity label, attribution text"]
  F --> T["Technical: triangle count, draw calls, texture sizes,<br/>reference-device results, named joint nodes"]
  T --> CP{"Content-policy check: entity flag sensitive_system_no_3d?"}
  CP -->|"yes"| B["Blocked: cannot attach (build-time and server check)"]
  CP -->|"no"| R["2D fallback attached; reviewer sign-off"]
  R --> SUB["Submit -> review -> publish with entity version"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens asset | ST06 `/studio/assets/[id]` | Preview in viewer; status (draft, cleared, withdrawn) |
| 2 | Licence | ST07 `/studio/licences/[id]` | Completeness meter as a checklist (not a score); per-model LICENSE governs (DL40); never Sketchfab Editorial / Isaac Sim assets |
| 3 | Fidelity | Asset detail | "Genuine model" or "Illustrative asset: X, not Y" text |
| 4 | Budgets | Asset detail | Results per reference device; fails → 2D-only on those device classes |
| 5 | Sign-off | Submit | Enters review; publish only with the entity's next version |

**Edge and error cases.** Upstream licence changes → re-verification task; Skydio X2 defence-variant check unresolved → blocks "Genuine model" label; asset for Spot → configuration review (commercial only).

**Accessibility notes.** Asset requires text alternative for the canvas and hotspot list completeness before clearance.

**Mobile vs desktop.** Desktop only.

---

### J21 — Senior editor second approval

| Field | Value |
|---|---|
| Persona | Senior editor (second approver), independent from the author and the first approver |
| Goal | Independently approve or return sensitive content: defence/security/medical profiles, misuse sections, Nightmare perspectives, every concept, every challenge stage, every Dragonfly stage, concept assets |
| Entry points | `/studio/reviews?queue=second-approval` |
| Modules | `studio` |
| Success criteria | Four-eyes enforced server-side (approver ≠ author ≠ first approver); written uplift test recorded; external-review evidence attached where required; decision immutable and logged |

```mermaid
flowchart TD
  Q["/studio/reviews?queue=second-approval"] --> O["Open item: diff vs published, first approver's notes, checklist results"]
  O --> U["Uplift test in writing: DNF question + concept prompts 1-4 (or Dragonfly per-stage checklist)"]
  U -->|"yes or unsure"| RET["Return to Draft with rationale"]
  U -->|"no uplift"| X{"External review required?"}
  X -->|"yes"| ERV["Attach signed external review (content-policy adviser;<br/>Dragonfly: protective-security practitioner + safeguarding adviser)"]
  X -->|"no"| APP["Approve"]
  ERV --> APP
  APP --> PUB["Ready to publish (publication event by publisher role)"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens queue | ST13 `/studio/reviews?queue=second-approval` | Items not authored or first-approved by this user; age in queue |
| 2 | Reviews | Item view | Rendered public preview (with labels), diff, checklists, sources |
| 3 | Uplift test | Required text fields | Cannot approve with any "yes/unsure" |
| 4 | External review | Attachment + reviewer name/role/date | Required for first concepts, `high` sensitivity concepts, Dragonfly case, first D&N pieces |
| 5 | Decides | Approve / Return | Logged in `reviews` with timestamp and rationale |

**Edge and error cases.** Only one senior editor available → item waits (no override) [Proposal; see Decisions]; approver later leaves → decision stands, audit kept.

**Accessibility notes / Mobile vs desktop.** As J18; desktop only.

---

### J22 — Admin role management

| Field | Value |
|---|---|
| Persona | Admin |
| Goal | Invite staff, assign and revoke roles, enforce MFA, and handle account operations (underage removal, data-request support, data-protection complaints) |
| Entry points | **[PROPOSED ROUTE: `/studio/admin/roles`]** and **[PROPOSED ROUTE: `/studio/admin/accounts`]** (the conventions' Studio list has no role/admin screen) |
| Modules | `studio`, `auth` |
| Success criteria | Least privilege; `research_service` never assignable to a person; granting `admin` or `senior_editor` needs a second admin's confirmation [Proposal]; every change audited; revocation immediate (sessions invalidated) |

```mermaid
flowchart TD
  R["/studio/admin/roles: staff list with roles, MFA status, last active"] --> I["Invite by email -> invitee passes neutral age screen -> signs in -> MFA enrolment -> role active"]
  R --> G["Change role"]
  G -->|"to senior_editor or admin"| C2["Second admin confirms"]
  G -->|"to editor or removal"| AP["Applied immediately; sessions refreshed"]
  C2 --> AP
  AP --> AU["Audit entry (who, what, when, why)"]
  A["/studio/admin/accounts"] --> UR["Underage report: verify signals promptly -> delete immediately, no grace window -> neutral notice"]
  A --> DR["Data-request support (export/delete status, explicit erasure due dates), no browsing of learner answers"]
  A --> CQ["DP complaints queue: acknowledge within 30 days, respond without undue delay, log outcome"]
```

| # | User action | Screen / route | System behaviour |
|---|---|---|---|
| 1 | Opens roles | ST15 `/studio/admin/roles` | `staff_roles` list |
| 2 | Invites | Invite dialog | Email invite; invitee passes the same neutral age screen (no staff exemption; Stage 1 reconciliation); role pending until MFA enrolled |
| 3 | Changes role | Role menu | Privileged grants require second-admin confirmation; reason required |
| 4 | Revokes | Revoke | Immediate; open reviews reassigned |
| 5 | Underage removal | ST16 `/studio/admin/accounts` | Search by account email only on a report; verify promptly (the account may be suspended while checking); on confirmation `ops.remove_underage_account()` deletes it **immediately, with no grace window** (#DL165); aggregate counter for LTBA record (B6) |
| 6 | Rights requests | ST16 `?tab=requests` | [Revision 2.6] Queue of `data_subject_requests` with due dates: explicit erasure requests completed within one month (`account.erase_on_request()`), any extension recorded with its reason; email or post requests logged with `account.log_dp_request()` |
| 7 | DP complaints | ST16 `?tab=complaints` | [Revision 2.6, #DL164] Each complaint shows its reference, received date and 30-day acknowledgement deadline; admin acknowledges (if not already automatic), investigates, records the response and closes; overdue items flagged daily; every status change logged; complaint text visible only here |

**Edge and error cases.** Last admin cannot remove own admin role; admin cannot approve content in the same transaction as granting themselves a role; lost MFA → recovery by second admin.

**Accessibility notes / Mobile vs desktop.** As J18; desktop only.

---

## 5. Mobile vs desktop: journey-level summary

| Journey | Mobile difference that changes the flow | Desktop |
|---|---|---|
| J01 | Priority-ordered single column; trust links in the drawer and footer (#DL129) | Two-column hero |
| J02 | Numeric keypad DOB; magic link may open the PWA | Same form |
| J03 | Filter sheet; compare tray as footer bar | Facet rail |
| J04 | Attribute accordion; sources bottom sheet; sticky mini-header | Sticky TOC; docked sources |
| J05 | Full-screen viewer; 2D default on weak devices | Inline viewer |
| J06 | 2 columns, swipe or stacked | 3 columns |
| J07 | List default | Graph default |
| J08 | Sub-nav tab strip | Sub-nav row; grid |
| J09/J10 | Full-screen 3D; no side-by-side compare (toggle instead) | Side panels; side-by-side compare |
| J11/J12 | Context collapses above inputs; step log sheet; sticky support link | Two columns; docked log |
| J13 | One item per screen | All items on one page |
| J15 | Drill-in sections | Tabs |
| J16 | Tables default | Board and charts |
| J18–J22 | Not supported (read-only notice) | Full |

---

## 6. IA gaps and inconsistencies found while writing these journeys

1. **D&N route list is ambiguous.** *Resolved (Stage 1 reconciliation): `_conventions.md` now lists them as children of `/dreams-nightmares`.* The conventions list `/dreams-nightmares/dreams, /nightmares, /dual-use, /case-studies, /foundations, /safeguards`. This document reads them as children of `/dreams-nightmares/`. `/dreams-nightmares/case-studies` (Future Case Studies listing) is distinct from the top-level `/case-studies` (Case Studies module).
2. **Where Project Dragonfly runs.** *Resolved (Stage 1 reconciliation — proposed): one DRAGONFLY seven-stage experience; the concept's `/challenge` route redirects to `/case-studies/project-dragonfly`.* It uses the case engine (`dn_seven_stage`). This document places it at `/case-studies/project-dragonfly`, listed in Future Case Studies, and proposes that `/dreams-nightmares/concepts/dragonfly/challenge` redirects to it. The alternative is a separate DRAGONFLY concept challenge. The extension spec (Foresight Architect: "two concepts plus the Dragonfly case study") implies two separate experiences, while the CPF ("Project Dragonfly challenge and one other concept challenge") implies one.
3. **Special-achievement criteria differ between documents.** *Resolved (Stage 1 reconciliation — proposed): one authoritative table in CPF "Special achievements", scaled to launch content; DNX §9 points to it.* Extension spec §9 and CPF disagree on several points: Daybreak dimensions; Lantern dimensions; Tomorrow's Steward (two concepts vs three); Foresight Architect (two concepts + Dragonfly with R5–R7 Proficient vs Dragonfly + one other with all six Proficient and R7 Advanced). With only CHRYSALIS and DRAGONFLY fully developed in the first release, **Signal Reader (three concepts)** and the CPF version of **Tomorrow's Steward (three challenges)** cannot be earned at launch unless brief-profile concepts supply held-out items.
4. **The template value is inconsistent.** *Resolved: `dn_seven_stage` everywhere; the IIA was patched.* It is `dn_seven_stage` in the extension spec and Dragonfly design, but `dnn_challenge` in implementation_impact_assessment.md. The impact assessment is the authority for table names, but not clearly for enum values.
5. *Partly resolved: `/dreams-nightmares/articles/[slug]`, `/auth/reset` (since dropped: not built, passwords not approved, #DL98), `/studio/admin/roles`, `/studio/admin/accounts` added to `_conventions.md` as Stage 1 additions.* **No routes for:** futures article detail; Academy modules and lessons; category hubs; site-wide search results; "How we label futures and concepts"; competency framework page; glossary; password reset; Studio admin (roles, accounts). This document uses query states or anchors where possible and marks the rest [PROPOSED ROUTE].
6. *Resolved (Stage 1 reconciliation — proposed): three DB roles plus capability flags (`creation_approval` = editorial lead, `policy_review`, …) held by `editor` or `senior_editor`; second approver a `senior_editor` independent of author and first approver; no override.* **Staff roles.** The IA lists researcher, editor, reviewer, second approver, learning designer and admin, plus a named "editorial lead" and "policy reviewer". The conventions have only `editor`, `senior_editor` and `admin`. Creation approval (editorial lead), policy review and second approval all fall to `senior_editor`. Two distinct senior editors are therefore needed for every concept (the policy reviewer and the second approver), and possibly a third person for creation approval.
7. **Tables the journeys need are missing from the authoritative list.** [database_design.md](database_design.md) proposes most of them: `age_screen_records`, `saved_items`, `private_notes`, `error_reports`, `data_subject_requests`, `lessons`, and the `concept_3d_restricted` flag value. **Still unowned:** consent records for the sign-up choices, the vetted support-resources list for content notes, and the first-party analytics event store. *Resolved (Stage 1 reconciliation): `account.consent_records` and `ops.analytics_events` added to database_design.md as flagged [GAP] specs; the support list is the existing `content.signposting_resources`.*
8. *Resolved (Stage 1 reconciliation — proposed): starting the Dragonfly case requires a signed-in, age-screened account; the DRAGONFLY profile and NIGHTMARE view stay public behind the content note.* **Anonymous access versus "adults only" content.** The IA lets anonymous visitors use Case Studies. The Dragonfly case is "adults only", and the DRAGONFLY 3D is "openly available to adult users", but anonymous visitors have not passed any age screen. A rule is needed; the proposal is below.
9. *Resolved (Stage 1 reconciliation — proposed): the age screen precedes any session, including anonymous ones.* **Anonymous sign-in before the age screen.** Supabase anonymous sessions hold interim progress from people whose age is unknown. The LTBA record should state this, and under-18 conversions must delete the data.

---

## Decisions requiring approval

> **Approved 2026-12-10 (revision 2.5).** The client accepted every recommendation in this section ("Accept recommendations"). Each item is consolidated in [README.md](README.md) §3 and recorded in decision_log.md (internal) as #DL(90 + n) for README decision n.

| # | Decision | Recommendation | Why |
|---|---|---|---|
| UJ-1 | Interpret D&N subsection routes as `/dreams-nightmares/{dreams,nightmares,dual-use,case-studies,foundations,safeguards}` | Approve | Resolves conventions ambiguity; keeps Case Studies module separate — *Status: Resolved in _conventions.md (Stage 1 reconciliation)* |
| UJ-2 | Project Dragonfly at `/case-studies/project-dragonfly`; `/dreams-nightmares/concepts/dragonfly/challenge` redirects there (one seven-stage experience for DRAGONFLY) | Approve, and reconcile Foresight Architect criteria accordingly | Avoids building two DRAGONFLY seven-stage experiences in the first release — *Status: Adopted as Stage 1 reconciliation proposal (R6)* |
| UJ-3 | Starting the Dragonfly case requires a signed-in, age-screened account; overview, content note and summary public | Approve | "Adults only" case; anonymous users have passed no age screen — *Status: Adopted as Stage 1 reconciliation proposal (R6)* |
| UJ-4 | DRAGONFLY profile (all perspectives, 3D) readable anonymously, NIGHTMARE behind content note | Approve | Matches "openly available"; content is policy-level — *Status: Adopted as Stage 1 reconciliation proposal (R6)* |
| UJ-5 | Do not store DOB; store only the screen outcome (`age_screen_records`); aggregate under-18 count (`child_use_signals`); session block on immediate retry | Approve (counsel to confirm against LTBA record needs) | Data minimisation; B5/B6 — *Status: Aligned across docs (R7)* |
| UJ-6 | Auth methods: ~~email magic link + email/password~~ **Approved 2026-12-10 (#DL98): email OTP / magic link only at launch; no passwords; passkeys later**; no cognitive CAPTCHA | Approved | WCAG 3.3.8; low friction |
| UJ-7 | Optional consents at sign-up: reminders (off), learning-gain study (off) | Approve | CPF opt-in reminders; DL47 |
| UJ-8 | Account deletion grace window of 14 days, cancellable by signing in | **Approved 2026-12-10 (#DL123)**, subject to counsel confirmation; `pending_deletion` status in database_design. *Revision 2.6 (#DL165): self-service only; explicit erasure requests complete within one month; underage accounts deleted immediately with no grace window* | Protects against accidental deletion; counsel to confirm |
| UJ-9 | Proposed routes: `/dreams-nightmares/articles/[slug]`, ~~`/auth/reset`~~ (not built, #DL98), `/studio/admin/roles`, `/studio/admin/accounts`; lessons as `?lesson=` inside `/academy/paths/[slug]`; category hubs as `/universe?category=` | Approve additions to _conventions.md | Journeys cannot complete without them — *Status: Routes added to _conventions.md (R9)* |
| UJ-10 | Four-eyes rule: author ≠ editorial reviewer; second approver ≠ author ≠ first approver; no override when only one senior editor is available | Approve | DL27 integrity — *Status: Aligned across docs (R8)* |
| UJ-11 | Granting `senior_editor` or `admin` requires a second admin; MFA mandatory for staff | Approve | Least privilege |
| UJ-12 | Studio desktop-only (≥ 1024 px) in MVP | Approve | Complex review UIs; small staff |
| UJ-13 | Award notices are calm, in-app only, no confetti by default; no push notifications in MVP | Approve | DL35 informational rewards; LTBA |
| UJ-14 | Reconcile special-achievement criteria (gap 3) in one authoritative table before item-bank work | Client/coordinator decision | Achievements must be attainable at launch — *Status: Done: CPF authoritative table (R5)* |
