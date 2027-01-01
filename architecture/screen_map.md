# RobotID: screen map

**Date:** 2026-12-10
**Status:** Stage 1 — approved 2026-12-10 (revision 2.5); revision 2.6 (2026-12-10): analytics opt-out, DP complaints form, erasure requests and immediate underage removal added to S-24, S-26, S-34, ST-16 and §1.2 (#DL162–#DL165); mobile bottom bar to be tested in the Stage 3 usability test (#DL129). Design document only. Nothing has been built.
**Product version:** brief v2.4 (revised_product_brief.md (internal))
**Companion Stage 1 docs:** [user_journeys.md](user_journeys.md) (journeys J01–J22 referenced here) · [architecture_overview.md](architecture_overview.md) · [database_design.md](database_design.md) (final table, view and RLS names) · [design_system.md](design_system.md) (components and tokens named here) · [product_backlog.md](product_backlog.md) · risk_register.md (internal) · [adr/](adr/)
**Binding inputs:** [_conventions.md](_conventions.md) · information_architecture.md (internal) · dreams_and_nightmares_extension_spec.md (internal) · speculative_concepts_catalogue.md (internal) · project_dragonfly_case_study_design.md (internal) · competency_and_progression_framework.md (internal) · implementation_impact_assessment.md (internal) (original table list)
**Stage 1 reconciliation (2026-12-10):** [database_design.md](database_design.md) is authoritative for schema and table names; rules set during reconciliation are tagged [Stage 1 reconciliation — proposed]; index and consolidated decisions in [README.md](README.md).

---

## 1. How to read this document

- **Screen IDs:** `S-nn` are public and learner screens; `ST-nn` are Editorial Studio screens. One route can host several *states*, written as query parameters (`?view=3d`, `?tab=`, `?stage=`). Query parameters carry only content references (slugs, IDs, tabs), **never personal data**.
- **Routes** follow [_conventions.md](_conventions.md) exactly. Routes the conventions lacked are marked **[PROPOSED ROUTE]**; S-36, S-37, ST-15 and ST-16 have since been added to the conventions as Stage 1 additions.
- **Data** names tables from the authoritative list in implementation_impact_assessment.md (internal), including its D&N additions. Public pages read published content only, through **published-read views**. Their names here (`v_published_*`) are placeholders for the `public` schema views in [database_design.md](database_design.md) (e.g. `public.robots`, `public.evidence_profiles`), which set the final names. Tables the screens need that are **not** on the authoritative list are marked *(not in authoritative list)*.
- **Rendering:** *Static/ISR* means statically generated and revalidated on a publication event, with no session read. *Dynamic* means rendered per request and reading a session. Dynamic pages are never cached by the CDN or the service worker (IA rule: cached pages must never leak user data across anonymous users).
- **Auth legend:** `anon+` = everyone, including `anon`; `learner` = signed-in, age-screened adult; `guest` = Supabase anonymous session (interim progress; created only after a passed age screen — Stage 1 reconciliation, R7); `staff` = `editor`, `senior_editor`, `admin`.

### 1.1 Standard states (defined once, referenced per screen)

| State | Standard behaviour | Notes |
|---|---|---|
| **Loading** | Skeletons that match the final layout; no spinners longer than 1 s without text; `aria-busy` on the region | Static pages rarely show loading; 3D and dynamic panels do |
| **Empty** | Explains *why* it is empty and what to do next; never shows "0 threats" style counters | Evidence empties use the attribute texts ("Not publicly documented") |
| **Error** | Inline message with retry; page-level errors use S-90/S-91; nothing silently disappears | Errors never expose stack traces or IDs beyond a reference code |
| **Offline** | PWA (Serwist) serves the cached app shell and previously visited **static** pages; dynamic pages show "You're offline: this page needs a connection"; submissions are blocked, not queued for scoring (server-side scoring only) | Service worker never caches `/profile`, `/auth/**`, `/studio/**`, quiz, challenge or case responses |
| **Reduced motion** | `prefers-reduced-motion` or the Profile setting (which overrides the OS both ways): no auto-rotate, no animated transitions; animations replaced by key-frame stills with text | WCAG 2.3.3 |
| **2D fallback** | 3D never required. Triggers: no WebGL2, failed device check, Save-Data, user setting "2D by default", load error, context loss, or a policy flag (`sensitive_system_no_3d`). Fallback shows annotated 2D images plus the HTML hotspot list | DL43; IA rules 1–5 |

### 1.2 Analytics principles (apply to every event below)

- **First-party only.** No third-party advertising or analytics SDKs (brief §5.1). Events go to a first-party endpoint and are stored in `ops.analytics_events` (added to [database_design.md](database_design.md) §7.14 as a flagged [GAP] in Stage 1 reconciliation).
- **No user identifier in events.** Each event has a random session ID that rotates at least daily and is never joined to `users`. It is **never derived from device properties** (no hash of user agent, HTTP headers or IP; no fingerprinting) (#DL163). Learning evidence lives in the scoring tables, not in analytics.
- **Never logged:** DOB or age, email, free text (search queries, notes, justifications, correction descriptions), quiz answers, IP addresses (truncated at ingest), precise location, device fingerprint.
- **Aggregate reporting only**, with a minimum cell size (proposal: 10) before any breakdown is displayed internally.
- **PECR basis (revision 2.6, #DL163).** "Cookieless" does not by itself take analytics outside PECR. Storing the session ID in the browser relies on the Sch. A1 para. 5 statistical-purposes exception, only while all four conditions hold: statistics-only purpose to improve the service; data shared only with processors helping with that; clear disclosure in the privacy notice (S-34); a simple, free way to object that is honoured. **Opt-out controls:** a toggle on `/privacy` for every visitor (stored as a first-party flag) and "Analytics: off" in Profile settings for learners; Global Privacy Control is honoured. After an objection the client sends no events. If any condition stops holding, a consent prompt with "Decline" as an equal choice becomes required (decision SM-4).
- Event naming: `object_action`, snake_case. Properties come from a fixed allow-list per event.

---

## 2. Global shell

### 2.1 Header

| Element | Desktop (≥ 1024 px) | Mobile (< 768 px) |
|---|---|---|
| Product mark | "RobotID" typeset wordmark (name token; "subject to trade-mark clearance" in metadata only, DL168); endorsement line "an Ikarus AI Labs initiative" in footer (DL57) | Same, compact |
| Primary nav | Home · Robotics Universe · Dreams & Nightmares · Case Studies · Academy · Observatory · Profile (Profile only when signed in; otherwise "Sign in") | Bottom tab bar: Home · Universe · D&N · Academy · Profile (signed out: "Sign in"); Case Studies, Observatory and trust links in the header "Menu" drawer (DS D8; #DL129, approved 2026-12-10; to be tested in the Stage 3 usability test) |
| Search | Search field opening an overlay: grouped results "Robots", "Speculative concepts (fictional)", "Case studies", "Lessons"; Enter goes to `/universe?q=` | Search icon → full-screen overlay |
| Account | Avatar-free account menu: Profile, Settings, Sign out (no public username, no avatar upload) | Profile tab (#DL129) |
| Skip link | "Skip to main content" first focusable element | Same |

### 2.2 Module sub-navigation

- **Robotics Universe:** Browse · Connections · Compare (with tray count).
- **Dreams & Nightmares:** a persistent module header with the central message, and a sub-nav: Dreams · Nightmares · Dual-Use Technologies · Future Case Studies · Technology Foundations · Human Safeguards. The utility link "How we label futures and concepts" goes to `/methods#futures-and-concepts` (see decision SM-2). Below the sub-nav sits the fiction notice: full on first visit, then one line; never removed.
- **Academy:** Paths · Achievements.
- **Profile:** tabs (§4.6).

### 2.3 Footer (trust links, on every public page)

About (`/about`) · Methods and evidence standards (`/methods`) · Content and information-hazard policy (`/content-policy`) · Corrections log and report an error (`/corrections`) · Accessibility statement (`/accessibility`) · Licences and attributions (`/licences`) · Privacy notice (`/privacy`) · Terms (adults only, 18+) (`/terms`).
Fixed lines: the non-affiliation notice ("RobotID is not affiliated with or endorsed by the manufacturers profiled"); "Every claim dated and re-verified on a published schedule" (DL20 wording); "an Ikarus AI Labs initiative".

### 2.4 Shared label components (from [design_system.md](design_system.md))

`MaturityLabel` (Existing/Emerging/Speculative, text + icon) · `EvidenceTag` (IV/MD/RD/PR/UC + confidence on expand) · `LastVerified` (date + "Due for re-verification") · `FictionBanner` / `FictionBadge` ("SPECULATIVE CONCEPT — FICTIONAL") · `AiImageLabel` ("AI-generated illustration — speculative concept") · `ValenceLabel` (Dream/Nightmare/Mixed, never red/green) · `FuturesClassLabel` · `TierChip` (RTF/RDC/ED/HE/FIC) · `ContentNote` · `PolicyNotice2D` · `ReportErrorLink` · `RankDisplay` ("Level n · Name" + disclaimer) · `BadgeStage` ("Name · Stage") · `SpecialAchievementTag`.

---

## 3. Navigation maps

### 3.1 Public and learner navigation

```mermaid
flowchart TD
  HDR["Global header: 7 areas + search + account"]
  FTR["Global footer: trust links"]

  HDR --> HOME["S-01 Home /"]
  HDR --> UNI["S-02 Universe /universe"]
  HDR --> DN["S-07 D&N hub /dreams-nightmares"]
  HDR --> CS["S-17 Case library /case-studies"]
  HDR --> AC["S-19 Academy /academy"]
  HDR --> OB["S-23 Observatory /observatory"]
  HDR --> PR["S-24 Profile /profile (learner)"]
  HDR --> SI["S-25 Sign in /auth/sign-in"]

  ALIAS["/future-robotics"] -->|"308 redirect"| DN

  UNI --> PROF["S-03 Evidence profile /universe/[slug]"]
  PROF --> V3D["S-04 3D viewer ?view=3d (civilian, cleared asset only)"]
  PROF --> CMP["S-05 Compare /universe/compare"]
  UNI --> CMP
  UNI --> CON["S-06 Connections /universe/connections"]
  PROF --> CON

  DN --> DR["S-08 Dreams"]
  DN --> NM["S-09 Nightmares"]
  DN --> DU["S-10 Dual-Use"]
  DN --> FCS["S-11 Future Case Studies"]
  DN --> FND["S-12 Technology Foundations"]
  DN --> SAF["S-13 Human Safeguards"]
  DR & NM & DU --> CP["S-14 Concept profile /dreams-nightmares/concepts/[slug]"]
  DR & NM & DU --> ART["S-36 Futures article (Stage 1 addition)"]
  CP --> CV["S-15 Concept 3D viewer ?view=3d"]
  CP --> CH["S-16 D&N challenge .../concepts/[slug]/challenge"]
  FCS --> CH
  FCS --> CPL["S-18 Case player /case-studies/[slug] (incl. Project Dragonfly)"]
  CS --> CPL
  FND -->|"signals today"| PROF
  CP -->|"foundations"| PROF

  AC --> PATH["S-20 Path /academy/paths/[slug] (?lesson=)"]
  PATH --> QZ["S-21 Quiz /academy/quiz/[id]"]
  AC --> ACH["S-22 Achievements /academy/achievements"]
  PR --> QZ

  SI --> SU["S-26 Sign up /auth/sign-up (18+ screen)"]
  SU --> CB["S-27 /auth/callback"]
  SI --> CB

  FTR --> AB["S-28 /about"]
  FTR --> ME["S-29 /methods"]
  FTR --> CPOL["S-30 /content-policy"]
  FTR --> COR["S-31 /corrections (log + report form)"]
  FTR --> ACC["S-32 /accessibility"]
  FTR --> LIC["S-33 /licences"]
  FTR --> PRV["S-34 /privacy"]
  FTR --> TRM["S-35 /terms"]
  PROF & CP & CPL & ART -->|"Report an error"| COR
```

### 3.2 Editorial Studio navigation

```mermaid
flowchart LR
  ST["ST-01 /studio dashboard"] --> Q["ST-02 /studio/queue"]
  ST --> EN["ST-03 /studio/entities"]
  EN --> CL["ST-04 /studio/claims"]
  EN --> SO["ST-05 /studio/sources"]
  ST --> AS["ST-06 /studio/assets"]
  AS --> LI["ST-07 /studio/licences"]
  ST --> CO["ST-08 /studio/concepts"]
  ST --> FU["ST-09 /studio/futures"]
  ST --> CA["ST-10 /studio/cases"]
  ST --> QU["ST-11 /studio/quizzes"]
  ST --> BA["ST-12 /studio/badges"]
  ST --> RV["ST-13 /studio/reviews"]
  ST --> PH["ST-14 /studio/publication-history"]
  ST --> AR["ST-15 /studio/admin/roles (Stage 1 addition)"]
  ST --> AA["ST-16 /studio/admin/accounts (Stage 1 addition)"]
  Q --> EN
  CL --> RV
  CO --> RV
  FU --> RV
  CA --> RV
  AS --> RV
  RV --> PH
```

---

## 4. Screen inventory: public and learner screens

### 4.1 Home

#### S-01 Home — `/`

| Field | Specification |
|---|---|
| Purpose | Orientation: what RobotID is and is not; where to start; what changed recently (J01) |
| Primary components | Hero with the product tagline as its headline (design_system.md §2A.1), an "Evidence, not certification" line and links to the Robotics Universe and Compare; "Demo or deployment?" spotlight card; Recently verified profiles (each with `MaturityLabel`, `LastVerified`); Latest D&N feature (concept card with `FictionBadge` or article card with `ValenceLabel`); Featured case study; Continue learning card (learner only, client-side island); Start here links (Academy path 1, D&N hub, Methods) |
| Data | `v_published_entities` (recent `publication_events`), `profile_versions`, `v_published_concepts`, `futures_articles` + `futures_labels`, `case_studies`; continue-learning: `case_study_attempts`, `user_progress`, `retrieval_schedule` (owner RLS) |
| Rendering | Static/ISR shell; continue-learning island fetched client-side after session check (never in the cached HTML) |
| Auth / role | `anon+`; learner island for `learner`/`guest` |
| States | Loading: island skeleton only. Empty: no recent publications → "No profiles re-verified this week; see the Observatory". Error: island fails → hidden with no layout jump. Offline: cached Home. Reduced motion: no animated hero. 2D fallback: n/a (no 3D on Home) |
| Key interactions | Open spotlight; search; continue learning; trust links |
| Analytics events | `page_view {route_template}`; `home_card_select {card_type}`; `search_open {source:"home"}` |
| Mobile layout | Single column in priority order: what this is → spotlight → search → continue (if any) → recently verified → D&N → case |

### 4.2 Robotics Universe

#### S-02 Browse and search — `/universe` (states `?category=`, `?q=`, facet params)

| Field | Specification |
|---|---|
| Purpose | Find robots by factual facets; category hubs as filtered states (J03) |
| Primary components | Facet rail (category ×15, maturity, autonomy mode, deployment status, evidence class, use context, "Speculative concepts (fictional)" facet off by default); category intro header; result cards (name, developer, category, `MaturityLabel`, deployment status, `LastVerified`, "2D only" tag where flagged); sort menu (name, last verified, status date); compare checkbox + tray |
| Data | `v_published_entities`, `entity_categories`, `robot_categories`, `entity_aliases`, `autonomy_assessments` (summary), `deployment_statuses`, `maturity_labels`, `content_policy_flags`; facet: `v_published_concepts` |
| Rendering | Static/ISR index + client-side filtering |
| Auth / role | `anon+` |
| States | Loading: card skeletons on first filter. Empty: "No robots match" + remove-filter suggestions + "Request coverage" link. Error: search backend down → static index notice. Offline: cached index if visited. Reduced motion: no card animations. 2D fallback: n/a |
| Key interactions | Filter; search; sort; add to compare; open profile |
| Analytics events | `catalogue_filter_apply {facet, value_count}`; `search_submit {results_bucket, has_filters}` (no query text); `compare_add {count}`; `concept_facet_toggle {on}` |
| Mobile layout | "Filters (n)" button → full-height sheet with "Show N results"; one-column cards; compare tray as sticky footer |

#### S-03 Evidence profile — `/universe/[slug]` (states `?panel=sources`, `?version=n`, `#demo-or-deployment`)

| Field | Specification |
|---|---|
| Purpose | The core template: 11 evidence attributes, sources, last-verified dates, version history; never a score (J04) |
| Primary components | Header (name, developer, category, `MaturityLabel`, deployment status + date, `LastVerified`, editorial status, non-affiliation notice); At a glance (4 text facts); Media region (2D default; "View in 3D" only if cleared asset and no `sensitive_system_no_3d`; otherwise `PolicyNotice2D`); 11 attribute sections in client order with Specifications block between 5 and 6; "Demo or deployment?" two-column section (attribute 5); Sources panel; Version history; Related (D&N signals, cases, lessons, Connections neighbours); `ReportErrorLink`; lens annotations (learner, opt-in) |
| Data | `profile_versions` (snapshot), `v_published_claims` (preferred rank), `claim_references`, `source_snapshots`, `sources`, `conflict_sets`, `autonomy_assessments`, `profile_editorial_sections`, `content_policy_flags`, `assets_2d`, `assets_3d`, `asset_licences`, `entity_relations`, `futures_signals`, `case_studies`, `gap_records`; lenses: `user_unlocks` (owner) |
| Rendering | Static/ISR per published version; lens annotations as client island |
| Auth / role | `anon+` (lenses: `learner`) |
| States | Loading: n/a for static; sources panel skeleton. Empty: per-attribute texts ("Not publicly documented"; "No limitations publicly documented. This does not mean none exist."); misuse/governance never empty. Error: unknown slug → S-90; merged slug → 301. Offline: cached if visited. Reduced motion: no transitions. 2D fallback: media region shows 2D; for flagged entities the 3D control is **not rendered** |
| Key interactions | Expand autonomy chip; open sources; read verbatim quote; open version; view in 3D; compare; report error; practice check |
| Analytics events | `page_view {route_template, entity_slug}`; `autonomy_chip_expand`; `sources_panel_open`; `source_quote_expand`; `version_view`; `viewer3d_open_request`; `report_error_open {content_type}`; `practice_check_complete {items}` |
| Mobile layout | Sticky mini-header; attribute accordion + jump menu; sources bottom sheet; media full-width; 3D opens full-screen (S-04) |

#### S-04 Real-robot 3D viewer — `/universe/[slug]?view=3d`

| Field | Specification |
|---|---|
| Purpose | Explore / Anatomy / Capability modes for civilian robots with a cleared asset (J05) |
| Primary components | `Viewer3D` (R3F): canvas, mode tabs (Explore · Anatomy · Capability), control bar (rotate ←/→/↑/↓, zoom ±, reset, preset views, play/pause/step for motion), hotspot list (HTML, primary keyboard path), hotspot/claim panel, fidelity + licence label, motion caption "Illustrative motion, not recorded behaviour", Safety-and-oversight layer toggle, "Back to 2D" |
| Data | `assets_3d`, `asset_licences`, `v_published_claims` (hotspot claims, capability status demonstrated only for motion), `robot_capabilities`; GLB from Storage/CDN with self-hosted Draco/Meshopt/KTX2 decoders |
| Rendering | Client component lazy-loaded on demand |
| Auth / role | `anon+` |
| States | Loading: progress with size; cancel. Empty: no hotspots → "No documented components to mark". Error: asset/context loss → auto 2D with message. Offline: 3D not cached → 2D. Reduced motion: no auto-rotate, motions become key frames with text. 2D fallback: annotated 2D + hotspot list |
| Key interactions | Mode switch; hotspot focus; play demonstrated motion; reset; exit |
| Analytics events | `viewer3d_load {entity_slug, outcome: loaded / fallback, fallback_reason, load_ms_bucket}`; `viewer3d_mode_select {mode}`; `hotspot_open {mode}`; `motion_play` |
| Mobile layout | Full-screen overlay; bottom control bar (≥ 24 px targets, 44 px recommended); hotspot bottom sheet; "Exit 3D" top-left |

#### S-05 Compare — `/universe/compare?ids=a,b[,c]`

| Field | Specification |
|---|---|
| Purpose | Attribute-by-attribute comparison of 2–3 robots, no aggregate (J06) |
| Primary components | Column headers (name, `MaturityLabel`, `LastVerified`, replace); comparison table (11 attributes + Specifications, each cell value + `EvidenceTag`); "Show differences only" (never hides limitations/uncertainties); cell source popover |
| Data | `profile_versions`, `v_published_claims`, `autonomy_assessments`, `profile_editorial_sections` |
| Rendering | Dynamic on query params but no session (cacheable per param set) |
| Auth / role | `anon+` |
| States | Empty: < 2 ids → picker. Error: invalid slug → "Not found" column; concept slug rejected. Offline: if cached. Reduced motion / 2D: n/a (no 3D in Compare) |
| Key interactions | Replace robot; toggle differences; open source |
| Analytics events | `compare_view {count}`; `compare_diff_toggle`; `compare_source_open` |
| Mobile layout | Max 2 columns; swipe with sticky attribute column, or stacked per-attribute mode |

#### S-06 Connections — `/universe/connections?focus=&layout=graph|list`

| Field | Specification |
|---|---|
| Purpose | Claim-backed capability graph: robot ↔ capability ↔ AI model ↔ organisation (J07) |
| Primary components | Graph canvas (precomputed layout), list/tree view, node and edge side panel (supporting claims), legend in text (solid = demonstrated, dashed = claimed/target), filters (node type, maturity), zoom/pan buttons |
| Data | `capability_nodes`, `capability_edges`, `robot_capabilities`, `entity_relations`, `v_published_claims` |
| Rendering | Static/ISR data file per focus neighbourhood; client render |
| Auth / role | `anon+` |
| States | Loading: list first, graph after. Empty: node with no edges → "No published relations yet". Error: graph fails → list. Offline: cached data. Reduced motion: no animated layout transitions. 2D fallback: list view |
| Key interactions | Select node/edge; refocus; switch layout |
| Analytics events | `connections_view {layout}`; `connections_node_select {node_type}`; `connections_edge_open` |
| Mobile layout | List default; graph opt-in full-screen |

### 4.3 Dreams & Nightmares

All D&N screens carry the module header, sub-nav and fiction notice. Every concept surface carries `FictionBadge`/`FictionBanner`.

#### S-07 D&N hub — `/dreams-nightmares` (alias `/future-robotics` → 308)

| Field | Specification |
|---|---|
| Purpose | Module landing: central message, fiction banner, six concept tiles, latest article (J08) |
| Primary components | Central message; tagline "A speculative robotics universe by Ikarus AI Labs"; banner (non-dismissible first visit, then one line); six `ConceptCard`s (fiction badge, capability chips "Interactive 3D"/"3D civil configuration"/"Profile"); latest futures article; sub-nav tiles (one click to each subsection) |
| Data | `v_published_concepts` (`speculative_concepts`), `concept_assets` (hero), `futures_articles`, `futures_labels` |
| Rendering | Static/ISR; banner state from local storage |
| Auth / role | `anon+` |
| States | Empty: concept not yet published → tile hidden (never "coming soon" teasers). Error: standard. Offline: cached. Reduced motion: static hero. 2D fallback: n/a |
| Key interactions | Open subsection; open concept |
| Analytics events | `page_view`; `dn_subsection_select {subsection}`; `concept_card_select {concept_slug}` |
| Mobile layout | Sub-nav as horizontal tab strip; tiles single column; banner compact |

#### S-08 Dreams — `/dreams-nightmares/dreams` · S-09 Nightmares — `/dreams-nightmares/nightmares` · S-10 Dual-Use Technologies — `/dreams-nightmares/dual-use`

| Field | Specification |
|---|---|
| Purpose | Filtered listings of perspectives and futures articles by valence (spec §2) |
| Primary components | Filter bar (futures class, maturity, category); cards: concept-perspective cards (fiction badge, perspective name) and article cards (`ValenceLabel`, `FuturesClassLabel`). Dreams cards show the "What could go wrong, and who is left out?" line. Nightmares cards show mitigation count, first safeguard actor and a content-note icon. Dual-Use adds a dual-use explainer (EU 2021/821; WHO 2022 model) |
| Data | `concept_perspectives`, `speculative_concepts`, `futures_articles`, `futures_labels`, `futures_mitigations` |
| Rendering | Static/ISR |
| Auth / role | `anon+` |
| States | Empty: "No published Nightmares in this filter" (no alarm styling). Error, offline: standard. Reduced motion: n/a. 2D: n/a |
| Key interactions | Filter; open perspective (deep-links to S-14 `?perspective=`); open article |
| Analytics events | `dn_list_filter {subsection, facet}`; `dn_card_select {item_type, subsection}` — **no reward or progress event for reading** |
| Mobile layout | Single-column cards; filter sheet |

#### S-11 Future Case Studies — `/dreams-nightmares/case-studies`

| Field | Specification |
|---|---|
| Purpose | Lists D&N challenges and the Project Dragonfly case; links to related main Case Studies |
| Primary components | Flagship card "Project Dragonfly" (content-note icon, "adults only, account required to start", duration); concept challenge cards (CHRYSALIS; DRAGONFLY's card opens Project Dragonfly — SM-7, adopted as Stage 1 reconciliation proposal). This page lists D&N (`dn_seven_stage`) cases only and is distinct from `/case-studies`; related civil cases |
| Data | `case_studies` (template, `concept_id`, content-note fields), `speculative_concepts` |
| Rendering | Static/ISR + learner progress island |
| Auth / role | `anon+` |
| States | Standard; empty → "Challenges for other concepts arrive in later releases" |
| Key interactions | Open challenge intro; open case overview |
| Analytics events | `challenge_card_select {case_slug, template}` |
| Mobile layout | Single column |

#### S-12 Technology Foundations — `/dreams-nightmares/foundations`

| Field | Specification |
|---|---|
| Purpose | For each concept, the real research and catalogue entries it extrapolates from, by tier |
| Primary components | Concept selector; tier-grouped lists; each link shows the real item's `MaturityLabel` + `EvidenceTag`; the concept side labelled fictional; never visually merged |
| Data | `concept_elements` (tier, `claim_id`, `source_id`), `v_published_claims`, `sources`, `v_published_entities`, `classification_tiers` |
| Rendering | Static/ISR |
| Auth / role | `anon+` |
| States | Element under review → "Source under review" badge; standard otherwise |
| Key interactions | Open evidence profile; open source |
| Analytics events | `foundation_link_open {target_type}` |
| Mobile layout | Accordion per concept |

**Built (DNM-07, 2026-12-29):** one section per concept with links to each, instead of a selector and accordions. A robot is linked when one of its published claims cites the same page as the element; editors do not link claims by hand. Each robot shows its maturity label; evidence classes stay on its profile. The "Source under review" note (DNM-13, 2026-12-30) is here and on the concept page. The analytics event is not built.

#### S-13 Human Safeguards — `/dreams-nightmares/safeguards`

| Field | Specification |
|---|---|
| Purpose | Cross-concept index of mitigations, safety mechanisms and governance instruments |
| Primary components | Filters by actor (manufacturer, operator, regulator, standards body, civil society, individual) and type; rows tagged "Exists today" (with reference) or "Fictional design proposal" |
| Data | `futures_mitigations`, `concept_perspectives`, `concept_elements` (FIC safeguards), `sources` |
| Rendering | Static/ISR |
| Auth / role | `anon+` |
| States | Standard |
| Key interactions | Filter; open reference; open concept |
| Analytics events | `safeguards_filter {facet}` |
| Mobile layout | Cards instead of table |

**Built (DNM-08, 2026-12-29):** cards at every width; filters by type and by "Exists today" or "Fictional design proposal". There is no filter by actor, because who acts is free text and not one of the listed groups. The analytics event is not built.

#### S-14 Concept profile — `/dreams-nightmares/concepts/[slug]` (states `?perspective=dream|nightmare|dual-use|compare`)

| Field | Specification |
|---|---|
| Purpose | Fully developed (CHRYSALIS, DRAGONFLY) or brief concept profile with three perspectives (J09, J10) |
| Primary components | `FictionBanner` (sticky); label bar (futures class per perspective, valence "Mixed", tier legend); premise marked FICTIONAL; exploration topics; Visual stage (hero with `AiImageLabel` or "artist's concept" caption + on-image badge; "Open interactive 3D" on fully developed concepts and SWARM); perspective switch (tabs, synced with viewer); `ContentNote` dialog before NIGHTMARE where set; element table (sortable by tier, `TierChip`, source, "projected from"); science panels (≥ 3 for fully developed); Technology Foundations; Human Safeguards; challenge entry; footer (sources, last reviewed, reviewer roles, approval reference, "About this image/model") |
| Data | `speculative_concepts`, `concept_perspectives`, `concept_elements`, `classification_tiers`, `concept_assets`, `asset_licences`, `futures_labels`, `futures_mitigations`, `v_published_claims`, `sources`, `case_studies` (challenge), `content_policy_flags` (`fictional_concept`, `ai_generated_media`, `content_note`) |
| Rendering | Static/ISR; perspective state client-side with URL sync |
| Auth / role | `anon+` (see decision UJ-4 in [user_journeys.md](user_journeys.md)) |
| States | Loading: n/a (static). Empty: brief profiles have no 3D or challenge, with no locked teasers. Error: standard. Offline: cached. Reduced motion: perspective switch without transitions. 2D fallback: annotated 2D illustrations per configuration and perspective |
| Key interactions | Switch perspective; acknowledge content note (Continue / Read summary / Stay); open 3D; sort elements; open foundation; start challenge; report error |
| Analytics events | `concept_view {concept_slug}`; `perspective_select {perspective}`; `content_note_choice {choice: continue / summary / stay}`; `concept_viewer_open_request`; `challenge_start_select` |
| Mobile layout | Compact sticky fiction banner + perspective segmented control below it; compare mode becomes a toggle; element table as cards |

#### S-15 Concept 3D viewer — `/dreams-nightmares/concepts/[slug]?view=3d`

| Field | Specification |
|---|---|
| Purpose | 360° navigation, tiered hotspots, configuration animation (CHRYSALIS), illustrative wing-beat/hover on a tethered stand (DRAGONFLY), sensor-field envelope, synced DREAM/NIGHTMARE annotation switch |
| Primary components | `Viewer3D` in concept mode: hatched fiction frame, in-canvas watermark, "About this model" button; preset views; configuration control (radio group: e.g. Capsule · Unfolding · Walker · Rolling); animation controls (play/pause/step/scrub) with caption "Illustrative animation of a fictional concept. Not a real device or recorded behaviour."; hotspot list mirrored in HTML; element card with `TierChip`; docked science panel |
| Data | `concept_assets` (GLB, provenance, label text), `concept_elements` (3D node names), `concept_perspectives` |
| Rendering | Client, lazy |
| Auth / role | `anon+` |
| States | Loading: progress + cancel. Empty: n/a. Error: fall back to 2D. Offline: 2D. Reduced motion: key-frame sequence with text per configuration. 2D fallback: annotated illustrations covering every hotspot and configuration |
| Key interactions | Orbit (buttons + drag), select configuration, play animation, focus hotspot, switch perspective (annotation layer, hotspot subset, backdrop mood only; model unchanged except documented failure state) |
| Analytics events | `viewer3d_load {concept_slug, outcome, fallback_reason}`; `configuration_select {configuration}`; `animation_play`; `hotspot_open {tier}` |
| Mobile layout | Full-screen; configuration bar at bottom; element cards as sheets; frame and watermark kept at all sizes |

#### S-16 D&N challenge player — `/dreams-nightmares/concepts/[slug]/challenge` (states `?stage=intro|1..7|debrief`)

| Field | Specification |
|---|---|
| Purpose | Seven-stage challenge on the single case engine (template `dn_seven_stage`) (J11) |
| Primary components | Stage header (fiction line, "Stage n of 7", stage type name, Save and exit); context column (situation, information available, "not known"); input column (tier-sort with select alternative, matching, option selection incl. "gather more information or escalate", stakeholder/risk/principle selectors, confidence ratings, optional free text); consequence panel after submit; step log drawer; debrief (six dimensions with evidence, R1–R7 feedback incl. cap explanations, roll-up to five competencies, exemplar path, fact-vs-fiction table, AREA prompts, Go further) |
| Data | `case_studies`, `case_study_stages` (`stage_type`), `case_study_options`, `case_study_attempts`, `case_study_responses`, `rubric_criteria`, `rubric_levels`, `rubric_scores`, `challenge_dimensions`, `questions`, `question_options`, `concept_elements`; writes via server actions only |
| Rendering | Dynamic (session) |
| Auth / role | `learner` or `guest` (guest evidence discarded unless converted, J02). [Stage 1 reconciliation — proposed] `/dreams-nightmares/concepts/dragonfly/challenge` does not render this player: it redirects (308) to `/case-studies/project-dragonfly` (S-18), which requires `learner` to start |
| States | Loading: stage skeleton. Empty: item bank exhausted → stage 7 date message. Error: submit failure → inputs preserved, retry. Offline: blocked submit, local draft kept. Reduced motion: no transitions. 2D fallback: stage 1 explore uses S-15's 2D |
| Key interactions | Submit stage; open step log; exit and resume; view debrief |
| Analytics events | `challenge_start {case_slug, signed_in}`; `challenge_stage_submit {stage_type}` (no answers); `challenge_exit {stage_type}`; `challenge_complete`; `debrief_section_open {section}` |
| Mobile layout | Single column: context collapsible above inputs; sticky stage header; step log bottom sheet |

### 4.4 Case Studies

#### S-17 Case library — `/case-studies`

| Field | Specification |
|---|---|
| Purpose | Library of branching civil cases, plus D&N cases cross-listed |
| Primary components | Filters (setting, decision type, source basis, template); case cards (role, duration, source basis "Fictionalised"/"Based on a real incident", content-note icon, fiction line for D&N cases) |
| Data | `case_studies`, `content_policy_flags` |
| Rendering | Static/ISR + progress island |
| Auth / role | `anon+` |
| States | Standard |
| Key interactions | Filter; open case |
| Analytics events | `case_filter {facet}`; `case_card_select {case_slug}` |
| Mobile layout | Filter sheet; single column |

#### S-18 Case player — `/case-studies/[slug]` (states `?stage=overview|note|1..n|debrief`; Project Dragonfly at `/case-studies/project-dragonfly`)

| Field | Specification |
|---|---|
| Purpose | Runs standard cases and the Project Dragonfly `dn_seven_stage` case (J12) |
| Primary components | Overview (objectives, role, source basis, duration, audience line, "no professional competence"); `ContentNote` gate (Start / Read summary first / Skip → alternative case); stage header with fiction line, **Support** link and Exit on every stage; "Real-world note" boxes visually separated and labelled REAL; 2D non-photoreal illustrations only (no 3D in any case); decision options incl. "gather more information or escalate"; justification selectors; consequence panel; step log; debrief (what happened and why it worked, your path vs exemplar, fact and fiction, rubric incl. R7, AREA reflection, calming close, support, Go further) |
| Data | As S-16, plus `case_studies.content_note`, support-list records = `content.signposting_resources` (database_design.md §7.7; editor-maintained and dated; no separate `support_resources` table) |
| Rendering | Overview/note static; stages dynamic |
| Auth / role | Overview: `anon+`. Standard cases: `guest` or `learner`. Project Dragonfly stages: `learner` only (signed-in, age-screened; UJ-3, adopted as Stage 1 reconciliation proposal). The DRAGONFLY profile and its NIGHTMARE view remain `anon+` behind the content note (UJ-4) |
| States | Loading/error/offline as S-16. Empty: n/a. Reduced motion: n/a (no animation). 2D fallback: n/a (2D by design) |
| Key interactions | Choose at content note; play stages; exit any stage; open support; debrief |
| Analytics events | `case_start {case_slug}`; `content_note_choice {choice: start / summary / skip}`; `case_stage_submit {stage_type}`; `case_exit {stage_type}`; `support_link_open {case_slug}` (count only); `case_complete` |
| Mobile layout | As S-16; Support link stays in the sticky stage header |

### 4.5 Academy

#### S-19 Academy home — `/academy`

| Field | Specification |
|---|---|
| Purpose | Learning paths, competency framework summary, entry to achievements |
| Primary components | Seven path cards (primary dimensions, lesson count); competency framework summary (five dimensions, four levels, "aligned with, not certified by"); signed-in: due re-checks and next unmet criterion; link to `/academy/achievements` |
| Data | `learning_paths`, `modules`, `competencies`, `competency_levels`, `competency_alignments`; owner: `user_progress`, `retrieval_schedule` |
| Rendering | Static + learner island |
| Auth / role | `anon+` |
| States | Standard; island hidden for anon |
| Key interactions | Open path; open due re-check |
| Analytics events | `path_select {path_slug}` |
| Mobile layout | Single column; due re-checks first when present |

#### S-20 Learning path — `/academy/paths/[slug]` (state `?lesson=[lesson-slug]`)

| Field | Specification |
|---|---|
| Purpose | Modules → lessons (linked to profiles) → retrieval quiz → applied task → case |
| Primary components | Module list with lesson steps; lesson reader (plain-language, linked claims, glossary terms) — rendered in-route via `?lesson=` because the conventions have no lesson route (decision SM-1); end-of-lesson 2–5 item practice check; "Take the counted check" → S-21 |
| Data | `learning_paths`, `modules`, `lessons` (proposed in database_design.md; not in the authoritative list), `quizzes`, `v_published_claims` |
| Rendering | Static/ISR + progress island |
| Auth / role | `anon+` (progress: `guest`/`learner`) |
| States | Standard |
| Key interactions | Navigate lessons; practice; start counted quiz |
| Analytics events | `lesson_view {path_slug, lesson_slug}`; `practice_check_complete {items}` |
| Mobile layout | Lesson list as drill-in; reader full-width |

#### S-21 Quiz — `/academy/quiz/[id]`

| Field | Specification |
|---|---|
| Purpose | Practice or held-out retrieval check; spaced re-check (J13) |
| Primary components | Header stating what the check counts towards; items (radio/checkbox), confidence rating per item; submit; result (per-item explanations with claim links, criteria met as text, next re-check date) |
| Data | `quizzes`, `questions`, `question_options`, `quiz_attempts`, `quiz_answers`, `retrieval_schedule`, `competency_evidence` (server write) |
| Rendering | Dynamic |
| Auth / role | `guest`/`learner` (anon practice allowed without evidence) |
| States | Loading: item skeleton. Empty: attempt limit → "Next attempt available [date]". Error: submit failure retry. Offline: blocked submit. Reduced motion: n/a. 2D: n/a |
| Key interactions | Answer; rate confidence; submit; open explanation |
| Analytics events | `quiz_start {quiz_type: practice / heldout / recheck}`; `quiz_submit {quiz_type, items}` (no answers or scores) |
| Mobile layout | One item per screen |

#### S-22 Achievements catalogue — `/academy/achievements`

| Field | Specification |
|---|---|
| Purpose | Public criteria for ranks, core badges and special achievements (J14) |
| Primary components | Ranks ("Level n · Name" + "reflects learning on RobotID, not a professional qualification"); eight core badges (Option B names, stage display, criteria, evidence, lens unlocked); separate "Dreams & Nightmares achievements" section (Daybreak, Lantern, Twin Paths, Signal Reader, Tomorrow's Steward, Foresight Architect) with plain descriptions, criteria and "no lens, no rank effect"; learner overlay shows own status (earned / pending re-check / not yet) |
| Data | `progression_levels`, `badges`, `achievement_types`, `special_achievements`, `learning_lenses`; owner: `user_badges`, `user_special_achievements`, `user_progress` |
| Rendering | Static + learner island |
| Auth / role | `anon+` |
| States | Achievements not attainable yet → "Available when more concept challenges are published" |
| Key interactions | Expand criteria |
| Analytics events | `achievement_criteria_expand {achievement_type}` |
| Mobile layout | List with disclosure per item |

### 4.6 Observatory and Profile

#### S-23 Observatory — `/observatory` (state `?tab=changes|status|governance|coverage|conflicts`)

| Field | Specification |
|---|---|
| Purpose | Public research-tracking dashboard without threat framing (J16) |
| Primary components | Fixed caption on every chart ("Counts reflect what RobotID has researched and verified…"); What changed list; four-column status board (Research / Experimental / Commercial / Operational) with "Include military and security systems" toggle off by default (text rows only); governance tracker; coverage and gaps with denominators and coverage date; open conflicts; data tables for every chart |
| Data | `observatory_snapshots`, `change_events`, `publication_events`, `corrections`, `conflict_sets`, `gap_records`, `v_published_entities` |
| Rendering | Static/ISR on snapshot refresh |
| Auth / role | `anon+` |
| States | Stale snapshot → "Data as of [date]" prominent. Empty tab → explanatory text. Standard otherwise |
| Key interactions | Switch tab; open changed profile; toggle military rows |
| Analytics events | `observatory_tab_select {tab}`; `observatory_item_open {item_type}` |
| Mobile layout | Tabs as scrollable strip; tables by default; board stacked |

#### S-24 Profile — `/profile` (tabs `?tab=progress|badges|lenses|saved|settings|data`)

| Field | Specification |
|---|---|
| Purpose | The learner's private space: progress, awards, lenses, saved items and notes, settings, data export and delete (J14, J15) |
| Primary components | **Progress:** five dimension rows (level, evidence items, D&N evidence listed under its core competency); `RankDisplay` with next rank as unmet criteria; private overall score collapsed and labelled; due re-checks; in-progress attempts. **Badges:** core badges row; separate special-achievements row. **Lenses:** toggles. **Saved:** bookmarks and private notes (author-only). **Settings:** reduced motion (overrides OS), 2D by default, text size, reminder opt-in, study opt-in, analytics opt-out (#DL163). **Data:** export request and status, delete account (explain → re-auth → typed confirm; 14-day grace window), "Request erasure of my data" (explicit request, reference and one-month due date, #DL165), "Make a data-protection complaint" (same form as S-34 `#complaint`, #DL164), status of my requests |
| Data | `user_profiles`, `user_progress`, `competency_evidence`, `competencies`, `progression_levels`, `user_badges`, `user_special_achievements`, `user_unlocks`, `learning_lenses`, `retrieval_schedule`, `case_study_attempts`, `quiz_attempts`; `saved_items`, `private_notes`, `data_subject_requests` (proposed in database_design.md, not in the authoritative list); *(not yet anywhere: `consent_records`)* |
| Rendering | Dynamic, `no-store`; never cached by the service worker |
| Auth / role | `learner` (owner only, RLS); `guest` sees a limited view with "Create an account to keep this" |
| States | Loading: skeletons. Empty: new account → "Start with path 1" (no zero-point bars). Error: standard. Offline: "Profile needs a connection". Reduced motion: no progress-bar animation. 2D: n/a |
| Key interactions | Expand evidence; open due re-check; toggle lens; edit note; change settings (incl. analytics opt-out); request export; delete account; request erasure; submit a DP complaint |
| Analytics events | `profile_tab_select {tab}`; `setting_change {setting}` (no value for privacy settings); `data_export_request`; `account_delete_confirm` (count only). No event for erasure requests or complaints; nothing at all after an analytics opt-out |
| Mobile layout | Tabs become a section list with drill-in; dimension rows stacked |

### 4.7 Authentication

#### S-25 Sign in — `/auth/sign-in`

| Field | Specification |
|---|---|
| Purpose | Return to an account (email OTP / magic link only; no passwords, #DL98) |
| Primary components | Email field; "Email me a sign-in link" (primary); one-time code entry as an alternative to the link; link to sign-up. No password field and no "Forgot password" link (`/auth/reset` not built, #DL98) |
| Data | Supabase Auth |
| Rendering | Dynamic |
| Auth / role | `anon`, `guest` |
| States | Error: generic "If an account exists we've sent a link" (no enumeration); rate-limit message. Offline: needs connection |
| Analytics events | `signin_start {method}`; `signin_link_sent` |
| Mobile layout | Single column; `autocomplete="email"` |

#### S-26 Sign up (18+ screen and consent) — `/auth/sign-up` (states `?step=dob|account|terms|sent`)

| Field | Specification |
|---|---|
| Purpose | Neutral DOB age screen, account creation, terms and optional choices (J02). The screen is one layer and a record for the LTBA evidence, **not the control that keeps children out** (#DL162; ADR-015) |
| Primary components | Step indicator; DOB as three labelled numeric fields (no cut-off hint); neutral refusal state; email + method; terms acceptance (required, links to `/terms` and `/privacy`); optional checkboxes unchecked (reminders; learning-gain study); "check your inbox" state |
| Data | Supabase Auth; `age_screen_records` (outcome only, DOB never stored; database_design.md); `account.users`/`account.user_profiles`; `account.consent_records` (added in Stage 1 reconciliation); `child_use_signals` (aggregate failed-screen count for the LTBA record) |
| Rendering | Dynamic |
| Auth / role | `anon`, `guest` (a guest already passed the screen and skips `?step=dob`) |
| States | Error: inline validation; implausible DOB. Under-18: neutral refusal, session flag; no session is created (the screen precedes any session). Offline: needs connection |
| Analytics events | `signup_step_view {step}`; `signup_complete`; under-18 outcomes counted server-side in aggregate only, **no client event** |
| Mobile layout | Numeric keypad for DOB; one step per screen |

#### S-27 Auth callback — `/auth/callback`

| Field | Specification |
|---|---|
| Purpose | Verify the email token, link the guest session, redirect to the originating page |
| Primary components | Progress message; error state "Link expired or already used: send a new link" |
| Data | Supabase Auth; guest-to-user linking of attempts |
| Rendering | Dynamic route handler |
| Auth / role | Token holder |
| States | Error as above |
| Analytics events | `auth_callback {outcome}` |
| Mobile layout | Same |

### 4.8 Trust pages (`trust` module)

All are static, `anon+`, readable offline when cached, linked from the footer, with no 3D. Analytics: `page_view` only.

| ID | Route | Screen | Purpose and primary components | Data |
|---|---|---|---|---|
| S-28 | `/about` | About | What RobotID is; named editorial lead; funding disclosure; independence and sponsorship policy; advisory board; "an Ikarus AI Labs initiative" (DL38, DL39) | CMS/static content |
| S-29 | `/methods` | Methods and evidence standards | Evidence classes and confidence; autonomy scale and rules; maturity labels; re-verification schedule (6/12/36 months); research engine overview; **anchors:** `#futures-and-concepts` (futures labels, five tiers), `#glossary`, `#demo-or-deployment` (proposed; see SM-2) | Static + `maturity_labels`, `classification_tiers` |
| S-30 | `/content-policy` | Content and information-hazard policy | Misuse level rule, uplift test, 2D-only policy, fiction and AI-image labelling, second approver, external review | Static |
| S-31 | `/corrections` (state `?about=[type]:[slug]#report`) | Corrections log and report form | Public dated log; "Report an error" form (category, description, optional source URL, optional email with stated purpose); acknowledgement with reference (J17) | `corrections` (public log); `error_reports` (editors-only; proposed in database_design.md) |
| S-32 | `/accessibility` | Accessibility statement | WCAG 2.2 AA + 2.3.3 conformance status, known issues, 2D mode, contact route | Static |
| S-33 | `/licences` | Licences and attributions | Per-asset attribution and SPDX licence, open-source notices, non-affiliation and trademark notes | `asset_licences` (public fields), `assets_3d`, `assets_2d`, `concept_assets` |
| S-34 | `/privacy` (anchors `#analytics`, `#complaint`) | Privacy notice, analytics opt-out and DP complaints | Data collected, lawful bases, no third-party ad SDKs, retention, rights, export/delete and explicit erasure (one month, #DL165). **`#analytics`** (#DL163): plain-language disclosure of the statistics-only purpose, what is stored in the browser, the processors used, and a **simple, free opt-out toggle** (honoured at once; Global Privacy Control respected); also discloses the age-screen retry token. **`#complaint`** (#DL164; DUAA s.103): electronic complaint form (what it is about, optional reply email; no account needed), reference shown on submit as the acknowledgement of receipt, "we will respond without undue delay", and how to escalate to the **Information Commission** (#DL167). The form is a client island posting to `account.submit_dp_complaint()`; the page itself stays static (no session read) | Static + `data_subject_requests` (insert only, via function) |
| S-35 | `/terms`, `/acceptable-use` (2026-12-31) | Terms and acceptable use | Adults only (18+); acceptable use; no professional qualification; content disclaimers | Static |

### 4.9 Proposed and system screens

| ID | Route | Screen | Notes |
|---|---|---|---|
| S-36 | `/dreams-nightmares/articles/[slug]` (Stage 1 addition to conventions) | Futures article | IA article template: label bar, scenario notice, scenario, signals today, what would have to be true, mitigations box, what you can do, go further, footer. Static/ISR; `anon+`; content note where set; 2D only (DL24 still applies to articles) |
| S-37 | ~~`/auth/reset`~~ | Password reset | **Not built — passwords not approved** (#DL98, approved 2026-12-10: email OTP / magic link only at launch; passkeys later). ID kept reserved |
| S-90 | (not-found) | 404 | Search box; merged-slug redirect handled before 404 |
| S-91 | (error) | 500 | Reference code; retry; status link |
| S-92 | (offline fallback) | Offline page | Lists cached pages; explains that progress needs a connection |
| — | `/future-robotics` | Redirect | 308 to `/dreams-nightmares` (DL87) |

---

## 5. Editorial Studio screens

**Global Studio rules.** `/studio/**` is dynamic, `no-store`, and restricted to staff by middleware and RLS. MFA is required. The Studio is desktop-only (≥ 1024 px; below that it shows a read-only notice). Every write is audited (`editorial.change_events`, `editorial.reviews`; database_design.md §11). No screen can publish without a recorded human approval. `research_service` has no UI. Studio analytics are operational metrics only (queue ages, check failure counts); there is no per-staff productivity tracking [Proposal].

### 5.1 Role mapping (IA staff roles → convention roles)

| IA role | Convention role | Notes |
|---|---|---|
| Researcher, learning designer, asset curator | `editor` | Drafts claims, sections, concepts, cases, items, assets |
| Editorial reviewer (non-sensitive) | `editor` (not the author) or `senior_editor` | Four-eyes: author cannot approve own item |
| Policy reviewer | `editor` or `senior_editor` holding capability `policy_review` [Stage 1 reconciliation — proposed] | Writes the uplift test |
| Second approver | `senior_editor` (different person from the author, the first approver and the policy reviewer — #DL101, approved 2026-12-10); no override | Mandatory for sensitive items and every concept |
| Editorial lead (named; concept creation approval) | Staff member holding capability `creation_approval` in `editorial.staff_roles.capabilities` (displayed as `is_editorial_lead`; Stage 1 reconciliation) | DL38 named lead |
| External reviewer | No account; sign-off recorded as an attachment by a `senior_editor` | Content-policy adviser; protective-security practitioner; safeguarding adviser |
| Admin | `admin` | Roles, accounts, no content approval by virtue of role alone |

### 5.2 Studio screen inventory

| ID | Route | Screen | Purpose and primary components | Data | Role | States and notes |
|---|---|---|---|---|---|---|
| ST-01 | `/studio` | Dashboard | My assigned reviews; items failing checks; queue ages; due re-verifications; second-approval queue count | `reviews`, `change_events`, `claims` | staff | Empty: "Nothing assigned" |
| ST-02 | `/studio/queue` | Research queue | Discovery leads (URL, budget class, spend, matched entity), manual research requests, gap records, merge candidates | `discovery_leads`, `gap_records`, `merge_candidates`, `entity_mentions`, `agents`, `activities` | editor+ | Budget exhausted → recorded gap, not silent omission |
| ST-03 | `/studio/entities` and `/studio/entities/[id]` (`?tab=review / claims / autonomy / editorial / flags / assets / versions`) | Entity workspace | Review packet (new/changed/conflicting/stale claims, autonomy-rule checks, missing fields, defence flags); autonomy sign-off per mode/context; editorial sections with info-hazard checklist; content-policy flags (`sensitive_system_no_3d` etc.); public-render preview; submit bar | `entities`, `entity_aliases`, `claims`, `claim_references`, `conflict_sets`, `autonomy_assessments`, `profile_editorial_sections`, `content_policy_flags`, `profile_versions` | editor+ (flags: senior_editor) | Stale packet when a source hash changes mid-review |
| ST-04 | `/studio/claims` and `/studio/claims/[id]` | Claims | Claim list with status/rank filters; detail with snapshot quote highlight, qualifiers, evidence class, confidence, conflict membership, revision history | `claims`, `claim_references`, `source_snapshots`, `conflict_sets` | editor+ | Quote unverified → cannot enter review |
| ST-05 | `/studio/sources` | Sources | Sources and snapshots; fetch mode; archived copy; syndication grouping; re-fetch request | `sources`, `source_snapshots` | editor+ | — |
| ST-06 | `/studio/assets` and `/studio/assets/[id]` | Assets | Real-robot and concept assets; viewer preview (with fiction frame for concepts); budgets per reference device; named joint nodes; 2D fallback; concept provenance log (creators, AI involvement, tools, prompts, human contributions, IPTC type, C2PA, label text, likeness and weapon-component checks, uplift review link) | `assets_3d`, `assets_2d`, `concept_assets`, `asset_licences`, `concept_assets` (provenance fields folded in; database_design.md §19 X4) | editor+ | Attach to `sensitive_system_no_3d` entity blocked (J20) |
| ST-07 | `/studio/licences` and `/studio/licences/[id]` | Licence register | SPDX, licence file and hash, NOTICE, modifications, trademark notes, fidelity label, attribution, reviewer, completeness checklist | `asset_licences` | editor+ | Incomplete record blocks publish |
| ST-08 | `/studio/concepts`, `/studio/concepts/new`, `/studio/concepts/[id]` (`?tab=overview / elements / perspectives / panels / assets / hotspots / safeguards / challenge`) | Concept editor | Proposal → creation approval → draft; tiered elements with source/claim pickers; perspective checklists; science panels; hotspot mapping ("no element, no hotspot"); safeguards; challenge link | `speculative_concepts`, `concept_elements`, `classification_tiers`, `concept_perspectives`, `concept_assets`, `futures_mitigations`, `futures_labels`, `case_studies` | editor+ (creation approval: editorial lead) | Always routes to policy review and second approval (J19) |
| ST-09 | `/studio/futures` | Futures editor | Article drafting with mandatory label fields, signals-today links (published claims only), mitigations box, "what you can do" | `futures_articles`, `futures_labels`, `futures_signals`, `futures_mitigations` | editor+ | Nightmare/Mixed without mitigations blocks submit |
| ST-10 | `/studio/cases` | Case and challenge builder | Template choice (standard / `dn_seven_stage`); stage editor with `stage_type`; options with consequences; rubric-criterion mapping (R1–R7); content note, skip route and support list; per-stage uplift checklist; "no 3D asset" check | `case_studies`, `case_study_stages`, `case_study_options`, `rubric_criteria`, `rubric_levels`, `challenge_dimensions` | editor+ | Option without consequence or unmapped stage blocks submit |
| ST-11 | `/studio/quizzes` | Item bank | Items tagged by dimension, level, linked claim; practice vs held-out pools; pre/post items; exemplars | `quizzes`, `questions`, `question_options`, `competencies`, `competency_levels` | editor+ | Held-out items never shown in previews outside the Studio |
| ST-12 | `/studio/badges` | Badges and achievements | Ranks, core badges, special achievements: criteria JSON, re-check rules, lens links; Contribute-artefact review queue (two reviewers for rank 5) | `progression_levels`, `badges`, `achievement_types`, `special_achievements`, `learning_lenses` | senior_editor | Criteria versioned (`scoring_rule_version`) |
| ST-13 | `/studio/reviews` (`?queue=editorial / policy / second-approval / external / concept-creation / corrections / contribute`) | Reviews | Unified queue with four-eyes filtering; item view with public preview, diff, checklist results, uplift-test form, external-review attachment; correction reports triage | `reviews`, `error_reports`, `artefact_reviews` | editor (editorial), senior_editor (policy, second approval, creation) | Approve disabled when uplift answer is yes/unsure (J21) |
| ST-14 | `/studio/publication-history` | Publication history | Publication events, profile versions, rollback (creates new version), public corrections entries | `publication_events`, `profile_versions`, `corrections` | senior_editor (rollback); editor (read) | Slug "publication-history" proposed (SM-5) |
| ST-15 | `/studio/admin/roles` (Stage 1 addition to conventions) | Roles | Staff list, invite (invitee passes the neutral age screen), role and capability changes with second-admin confirmation for privileged roles, revoke, MFA status | `editorial.staff_roles`, `editorial.change_events` | admin | Last admin cannot self-demote (J22) |
| ST-16 | `/studio/admin/accounts` (Stage 1 addition to conventions; tabs `?tab=underage`, `requests`, `complaints`) | Account operations | Underage-report handling (verify, then **immediate deletion with no grace window**, aggregate counter; #DL165); rights-request queue with due dates (explicit erasure within one month; recorded extensions); **DP complaints queue** (reference, received date, 30-day acknowledgement deadline, response, outcome; overdue flags; #DL164); no access to learner answers | `account.users`, `account.data_subject_requests`, `ops.underage_account_removals`, `ops.child_use_signals` | admin | Look-up only from a report reference; every status change logged |

---

## 6. Route coverage check

| Convention route | Screen(s) |
|---|---|
| `/` | S-01 |
| `/universe`, `/universe/[slug]`, `/universe/compare`, `/universe/connections` | S-02, S-03 (+S-04 state), S-05, S-06 |
| `/dreams-nightmares` (+ `/future-robotics` redirect) | S-07 |
| `/dreams-nightmares/dreams`, `/nightmares`, `/dual-use`, `/case-studies`, `/foundations`, `/safeguards` | S-08, S-09, S-10, S-11, S-12, S-13 (read as children of `/dreams-nightmares`; decision UJ-1) |
| `/dreams-nightmares/concepts/[slug]`, `/dreams-nightmares/concepts/[slug]/challenge` | S-14 (+S-15 state), S-16 |
| `/case-studies`, `/case-studies/[slug]` | S-17, S-18 |
| `/ready/home-robot-safety` | Home robot safety guide (EP-34; readiness policy §7) |
| `/academy`, `/academy/paths/[slug]`, `/academy/quiz/[id]`, `/academy/achievements` | S-19, S-20, S-21, S-22 |
| `/observatory` | S-23 |
| `/profile` | S-24 |
| `/about`, `/methods`, `/content-policy`, `/corrections`, `/accessibility`, `/licences`, `/privacy`, `/cookies`, `/terms`, `/acceptable-use` | S-28 to S-35 |
| `/auth/sign-in`, `/auth/sign-up`, `/auth/callback` | S-25, S-26, S-27 |
| `/studio/**` (queue, entities, claims, sources, assets, concepts, futures, cases, quizzes, badges, reviews, publication history, licences) | ST-01 to ST-14 |
| Stage 1 additions to conventions | S-36, S-37, ST-15, ST-16 |

---

## 7. Wireframes (wireframe-level, desktop unless noted)

### 7.1 Home — `/` (desktop)

```
+------------------------------------------------------------------------------+
| RobotID  Home  Robotics Universe  Dreams & Nightmares  Case Studies         |
|           Academy  Observatory                     [ Search robots... ] Sign in|
+------------------------------------------------------------------------------+
| Discover robotics solutions. Understand their evidence.                      |
| See what robots can really do, how we know, and when we last checked.        |
| We do not rate threats or rank robots.  [How we verify ->]                   |
|                                                                              |
| +-------------------------------------+  +---------------------------------+ |
| | DEMO OR DEPLOYMENT?                 |  | CONTINUE LEARNING (signed in)   | |
| | "Is this humanoid really working    |  | Path 2 - Autonomy and oversight | |
| |  on its own?"                       |  | Re-check due from 17 Dec        | |
| | Demonstrated: lab demo [RD]         |  | [Resume]                        | |
| | Claimed: "fully autonomous" [MD]    |  +---------------------------------+ |
| | [Read the evidence ->]              |                                      |
| +-------------------------------------+                                      |
|                                                                              |
| RECENTLY VERIFIED                                                            |
| +----------------+ +----------------+ +----------------+ +----------------+  |
| | Agility Digit  | | Waymo Driver   | | Unitree G1     | | Franka FR3     |  |
| | [o] Existing   | | [o] Existing   | | [o] Existing   | | [o] Existing   |  |
| | Verified 02 Dec| | Verified 28 Nov| | Verified 25 Nov| | Verified 20 Nov|  |
| +----------------+ +----------------+ +----------------+ +----------------+  |
|                                                                              |
| Dreams & Nightmares                        | FEATURED CASE STUDY             |
| [SPECULATIVE CONCEPT - FICTIONAL]          | Cobot near-miss on a line       |
| PROJECT CHRYSALIS  (artist's concept img)  | Role: safety manager - 25 min   |
| Capsule that becomes a walker. Interactive | Fictionalised - content note    |
| 3D. [Explore ->]                           | [Open ->]                       |
+------------------------------------------------------------------------------+
| About | Methods | Content policy | Corrections | Accessibility | Licences |   |
| Privacy | Terms (18+)   Not affiliated with manufacturers profiled.           |
| Every claim dated and re-verified on a published schedule. An Ikarus AI Labs |
| initiative.                                                                  |
+------------------------------------------------------------------------------+
```

### 7.2 Evidence profile — `/universe/[slug]` (desktop; mobile note below)

```
+------------------------------------------------------------------------------+
| Universe > Humanoids > Unitree G1                                            |
| UNITREE G1                         [o] Existing   Commercially available     |
| Unitree Robotics - Humanoid        (evidenced 2025-xx)                       |
| Profile last verified: 25 Nov 2026     Editorial status: Reviewed            |
| RobotID is not affiliated with or endorsed by Unitree Robotics.             |
+---------------------------+--------------------------------------------------+
| ON THIS PAGE              | AT A GLANCE                                      |
| At a glance               | Autonomy: [Teleoperated - demos] [Task-level -   |
| Media                     |   lab] (expand: quote + source)                  |
| 1 Autonomy mode           | Human role: operator with remote control [MD]    |
| 2 Evidence classification | Status: Commercially available                   |
| 3 Status                  | Evidence mix: 14 claims - 2 IV, 9 MD, 3 PR       |
| 4 Human oversight         +--------------------------------------------------+
| 5 Demo or deployment?     | MEDIA   [2D diagram (default)]  [View in 3D]     |
|   Specifications          | Genuine model - BSD-3-Clause - attribution       |
| 6 Limitations             +--------------------------------------------------+
| 7 Safety mechanisms       | 5 DEMONSTRATED vs CLAIMED                        |
| 8 Known uncertainties     | Demonstrated            | Claimed                |
| 9 Beneficial applications | Joint range (lab) [RD]  | "Agile" (marketing)    |
| 10 Misuse implications    | Walking (demo) [PR]     | Target: ... (Target)   |
| 11 Governance questions   +--------------------------------------------------+
| Sources                   | 8 KNOWN UNCERTAINTIES                            |
| Version history           | - Two pages give different payloads (x; y)       |
| Related                   | - Height not publicly documented                 |
|                           | Due for re-verification: battery life [!]        |
| [Report an error]         +--------------------------------------------------+
|                           | SOURCES (grouped by evidence class)        [open]|
|                           | VERSION HISTORY: v7 25 Nov 2026 | v6 ... [view]  |
+---------------------------+--------------------------------------------------+
Mobile: sticky mini-header (name, [o] Existing, Verified 25 Nov); "On this page"
becomes a jump menu; each attribute is an accordion; Sources opens a bottom
sheet; View in 3D opens the full-screen viewer.
```

### 7.3 3D viewer — `/universe/[slug]?view=3d` (desktop)

```
+------------------------------------------------------------------------------+
| UNITREE G1 - 3D                Genuine model - Licence - Attribution [Back 2D]|
| Mode: ( Explore ) ( Anatomy ) (*Capability*)      [Safety & oversight layer] |
+-----------------------------------------------------+------------------------+
|                                                     | HOTSPOTS (list = canvas)|
|                                                     | > Knee joint      [MD] |
|                [ 3D canvas: robot on neutral       ]| > Depth camera    [MD] |
|                [ stage, hotspot markers >= 24 px   ]| > Emergency stop  [MD] |
|                                                     | > Battery         [MD] |
|                                                     +------------------------+
|                                                     | KNEE JOINT             |
| Caption: Illustrative motion, not recorded          | Claim: joint range ... |
| behaviour. Demonstrated in lab [RD].                | Source: ... [quote]    |
+-----------------------------------------------------+ Last verified 25 Nov   |
| [<] [>] [^] [v]  [+] [-]  [Reset]  Front Side Top   |                        |
| Motion: [Play] [Pause] [Step]                       |                        |
+-----------------------------------------------------+------------------------+
| Text alternative: "Unitree G1, front view, 4 documented components marked."  |
+------------------------------------------------------------------------------+
Flagged entity (sensitive_system_no_3d): this screen never renders; S-03 shows
"Shown in 2D by policy: RobotID does not present military or security
systems as interactive models."
```

### 7.4 D&N concept profile with view switch — `/dreams-nightmares/concepts/dragonfly` (desktop, then mobile)

```
+------------------------------------------------------------------------------+
| [SPECULATIVE CONCEPT - FICTIONAL]  PROJECT DRAGONFLY                (sticky)  |
| A speculative robotics universe by Ikarus AI Labs                            |
| Label bar: Futures class (per view) | Valence: Mixed | Tiers: RTF RDC ED HE FIC|
| Includes a NIGHTMARE perspective on privacy and public safety.               |
+------------------------------------------------------------------------------+
| Premise (FICTIONAL): a tethered insect-scale research robot at an invented   |
| lab...                                                                       |
| View:  [ DREAM ]  [*NIGHTMARE*]  [ DUAL-USE ]  [ Compare ]                   |
+-------------------------------------+----------------------------------------+
| +--hatched fiction frame---------+  | NIGHTMARE PERSPECTIVE                  |
| | [3D: tethered test stand]      |  | - Covert surveillance and privacy      |
| | watermark: SPECULATIVE CONCEPT |  | - Public debate (both positions,       |
| |  - FICTIONAL                   |  |   attributed)                          |
| | hotspots: wings RDC, legs RDC, |  | - Governance lag; accountability gaps  |
| | tether RDC, ID plate FIC       |  | - Misinformation outrunning capability |
| +--------------------------------+  | MITIGATIONS AND GOVERNANCE             |
| Caption: Illustrative animation of  | Remote ID - regulator - Exists today   |
| a fictional concept.                | DPIA - operators/DPOs - Exists today   |
| [About this model] [2D view]        | ID plate - fictional lab - Proposal    |
|                                     | WHAT YOU CAN DO -> ...                 |
+-------------------------------------+----------------------------------------+
| ELEMENTS (sort by tier)  | Tier | Real today (source) | Extrapolated/invented|
| Untethered flapping      | RDC  | ...                 | outdoor flight (HE)  |
| Four-wing body, name     | FIC  | -                   | Invented             |
+------------------------------------------------------------------------------+
| Science panels (3+) | Technology Foundations | Human Safeguards              |
| [Start: Project Dragonfly case study ->]  (account required; content note)   |
| Footer: sources - last reviewed - reviewer roles - About this image/model    |
+------------------------------------------------------------------------------+

On first selecting NIGHTMARE:
+-------------------------------------------+
| About this view                           |
| It discusses privacy, misuse at policy    |
| level and public safety. No violence is   |
| shown and nothing describes how harm      |
| could be done.  Support: [link]           |
| [Continue to NIGHTMARE] [Read summary]    |
| [Stay on DREAM]                           |
+-------------------------------------------+

Mobile:
+------------------------------+
|[FICTIONAL] PROJECT DRAGONFLY | <- compact banner, sticky
| DREAM | NIGHTMARE | DUAL-USE | <- segmented, sticky
+------------------------------+
| [hero image + labels]        |
| [Open interactive 3D]        |
| Now showing: NIGHTMARE       |
| > Risks (accordion)          |
| > Mitigations (accordion)    |
| > Elements (cards)           |
+------------------------------+
```

### 7.5 Case or challenge stage screen — `/case-studies/project-dragonfly?stage=5` (desktop)

```
+------------------------------------------------------------------------------+
| Fictional case study: people, places and organisations are invented.         |
| PROJECT DRAGONFLY  -  Stage 5 of 7: Evaluate safeguards     [Support] [Exit] |
| [====o====o====o====*====.====.====]                       [Step log (5)]    |
+-------------------------------------+----------------------------------------+
| YOUR ROLE: council privacy officer  | YOUR DECISION                          |
|                                     | ( ) Approve blanket recording          |
| SITUATION                           | ( ) Reject all measures                |
| The council proposes flying camera  | ( ) Rely on human measures in train    |
| drones over the whole event...      |     and document why                   |
|                                     | ( ) Narrow, time-limited measure only  |
| WHAT YOU KNOW                       |     if the DPIA shows necessity        |
| - Assessment team engaged           | ( ) Gather more information or         |
| - Venue procedures reviewed         |     escalate: ask the regulator        |
| WHAT IS NOT KNOWN                   |                                        |
| - Whether any device threat exists  | WHY? (select all that apply)           |
|                                     | Stakeholders [ ] attendees [ ] R. ...  |
| +-REAL-WORLD NOTE (REAL)----------+ | Risks        [ ] chilling effect ...   |
| | Regulator guidance on drone     | | Principles   [ ] necessity [ ] ...    |
| | video: lawful basis, necessity, | | Residual risk [ select ]               |
| | proportionality. [source]       | | Notes (optional, not scored)           |
| +---------------------------------+ | [                                    ] |
|                                     | Confidence: (low) (med) (high)         |
| [2D illustration, non-photoreal,    |                                        |
|  labelled]                          |            [Submit this stage]         |
+-------------------------------------+----------------------------------------+
After submit: CONSEQUENCE panel replaces the inputs ("What happened next and what
you did not know"); no right/wrong badge; [Continue to stage 6].
No timer. Step log lists every situation and choice so far.
```

### 7.6 Academy progress — `/profile?tab=progress` (desktop)

```
+------------------------------------------------------------------------------+
| PROFILE (private - only you can see this)                                    |
| [Progress] [Badges & achievements] [Lenses] [Saved & notes] [Settings] [Data] |
+------------------------------------------------------------------------------+
| Level 2 - Robotics Analyst                                                   |
| Levels reflect learning on RobotID, not a professional qualification.       |
| NEXT: Level 3 - Safety Specialist. Still needed:                             |
|  - Apply in Safety awareness: one rubric-scored case study                   |
|  - Apply in Responsible decision-making: re-check available from 17 Dec      |
+------------------------------------------------------------------------------+
| YOUR COMPETENCIES                 Level        Evidence                      |
| Scientific understanding          Apply        6 items  [show]               |
| Evidence assessment               Apply        5 items  [show]               |
| Critical thinking                 Apply        4 items  [show]               |
| Safety awareness                  Recognise    3 items  [show]               |
|   incl. D&N: CHRYSALIS challenge - Risk awareness + Human safety             |
| Responsible decision-making       Recognise   2 items  [show]               |
|  (levels as text: Recognise > Apply > Decide > Contribute; no bars ranking)  |
+------------------------------------------------------------------------------+
| DUE RE-CHECKS                      | IN PROGRESS                             |
| Evidence & Claims - from 17 Dec    | CHRYSALIS challenge - stage 4 [Resume]  |
| [Open]                             |                                         |
+------------------------------------+-----------------------------------------+
| Private summary score (never compared, never a gate)  [show]                 |
+------------------------------------------------------------------------------+
```

---

## 8. Screen-level IA gaps and inconsistencies

These add to the gaps listed in [user_journeys.md](user_journeys.md) §6.

1. *Partly resolved (Stage 1 reconciliation): S-36, S-37, ST-15, ST-16 routes added to `_conventions.md`; S-37 `/auth/reset` later dropped (not built, passwords not approved, #DL98).* **Missing routes.** The conventions have no route for: futures article detail; Academy lessons; category hubs; site-wide search results; the "How we label futures and concepts" page; the competency framework page; the glossary; password reset; Studio admin. They are handled here as query states or anchors (`?lesson=`, `?category=`, `/universe?q=`, `/methods#…`) or as [PROPOSED ROUTE] (S-36, S-37, ST-15, ST-16).
2. **Studio areas without a convention slug.** Autonomy sign-off and editorial sections are tabs inside `/studio/entities/[id]`. Rubric editing sits inside `/studio/cases`. Contribute-artefact review and correction triage sit inside `/studio/reviews`. Underage-account removal has no home in the conventions at all.
3. **Tables screens need but the authoritative list lacks.** [database_design.md](database_design.md) already proposes `saved_items`, `private_notes`, `lessons`, `age_screen_records`, `data_subject_requests`, `error_reports`, `child_use_signals`, `artefact_reviews` and the `concept_3d_restricted` flag value. **Still missing from every document:** `consent_records` (sign-up choices and versions), `support_resources` (the vetted support list for content notes), and `analytics_events` (first-party analytics store). `asset_provenance_log` is proposed in the spec but needs confirming in the database design. *Resolved (Stage 1 reconciliation): `account.consent_records` and `ops.analytics_events` added to database_design.md as flagged [GAP] specs; the support list is `content.signposting_resources`; provenance is folded into `content.concept_assets` (X4).*
4. **The `case_studies.template` value was inconsistent.** *Resolved: `dn_seven_stage` everywhere; the IIA was patched.*
5. **The IA says "articles 2D only".** DL24 (2D for articles) was superseded only for concepts (DL74), so S-36 stays 2D. This is consistent, but worth stating in the article template.
6. **Observatory and Profile sub-sections** are tabs (`?tab=`). If deep-linkable sub-routes are preferred, the conventions need them.
7. **"Demo or deployment?" explainers** are a Universe sub-section in the IA but have no route. Here they are a per-profile section (`#demo-or-deployment`), the Home spotlight, Academy path 1 and a `/methods` anchor.

---

## Decisions requiring approval

> **Approved 2026-12-10 (revision 2.5).** The client accepted every recommendation in this section ("Accept recommendations"). Each item is consolidated in [README.md](README.md) §3 and recorded in decision_log.md (internal) as #DL(90 + n) for README decision n.

| # | Decision | Recommendation | Why |
|---|---|---|---|
| SM-1 | Lessons rendered inside `/academy/paths/[slug]?lesson=` rather than a new lesson route | Approve for MVP, or add `/academy/paths/[slug]/[lesson]` to conventions | Conventions list no lesson route |
| SM-2 | "How we label futures and concepts", glossary and "Demo or deployment?" explainer as anchors on `/methods` | Approve | Keeps trust content in the `trust` module; no new routes |
| SM-3 | Category hubs and search results as states of `/universe` (`?category=`, `?q=`); site-wide search as a header overlay | Approve | Shareable URLs without new routes |
| SM-4 | Cookie-less, first-party analytics with rotating session ID, no user ID, allow-listed properties, minimum cell size 10; consent prompt only if counsel deems the session ID non-essential | Approve, counsel to confirm PECR position. *Revision 2.6 (#DL163): PECR Sch. A1 para. 5 with disclosure and opt-out (§1.2); session ID random, never a device-property hash* | Brief §5.1; no ad SDKs |
| SM-5 | Studio slugs: `queue`, `entities`, `claims`, `sources`, `assets`, `concepts`, `futures`, `cases`, `quizzes`, `badges`, `reviews`, `publication-history`, `licences`; plus proposed `admin/roles`, `admin/accounts` | Approve and add to conventions | Conventions name areas, not slugs; admin area missing — *Status: admin slugs added to _conventions.md (R9)* |
| SM-6 | Mobile bottom tab bar: ~~Home · Universe · D&N · Academy · More~~ **Approved 2026-12-10 (#DL129): DS D8 — Home · Universe · D&N · Academy · Profile; Case Studies and Observatory in the drawer; tested against the "More" alternative in the Stage 3 usability test** | Approved | Seven top-level items do not fit a phone tab bar |
| SM-7 | DRAGONFLY concept "challenge entry" points to the Project Dragonfly case (see UJ-2) | Approve | One DRAGONFLY seven-stage experience in first release — *Status: Adopted as Stage 1 reconciliation proposal (R6)* |
| SM-8 | Service worker never caches dynamic routes (`/profile`, `/auth/**`, `/studio/**`, quiz, challenge, case stages); offline submissions blocked, not queued | Approve | IA no-leak rule; server-side scoring |
| SM-9 | Add the missing tables in §8.3 to the authoritative list (via [database_design.md](database_design.md)) | Approve | Screens cannot be built without them — *Status: Done in database_design.md (R11)* |
| SM-10 | Role designation `is_editorial_lead` on `staff_roles` for concept creation approval | Approve | DL38 named lead without a new role — *Status: Implemented as capability `creation_approval` (R8)* |
| SM-11 | No "coming soon" or locked teasers for unpublished concepts or unattainable achievements beyond a neutral availability line | Approve | Avoids engagement nudges (LTBA, DL35) |
| SM-12 | Compare limited to 2 columns on mobile, 3 on desktop; concepts excluded from Compare and Connections in MVP | Approve | Readability; DL75 |
