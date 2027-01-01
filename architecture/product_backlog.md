# RobotID: product backlog and release plan

**Date:** 2026-12-16 **Revision 2.9 (2026-12-16): architecture review against `main` (`bfe1e39`): new §11.0a (status by epic and build-order deviation); §11.0 "what remains" re-ordered around the release gates; Stage 1 wording corrected. No story added, removed or re-prioritised; counts unchanged.** **Revision 2.8 (2026-12-11): readiness purpose (#DL169–#DL174): new epic EP-34 "Be ready" (10 stories: 7 Must, 2 Should, 1 Won't); "Demo or deployment?" (CSC-02, HOME-01) and the Work and career path brought forward to the slices after the first published profiles (§11.0).** **Revision 2.7 (2026-12-10): product name RobotID chosen (#DL168); EXT-01 now covers "RobotID" clearance; EXT-22 chosen, pending clearance; PRD-06 and POL-16 refer to "RobotID".**
**Status:** Stage 1 — approved 2026-12-10 (revision 2.5); backlog decisions approved (#DL149–#DL156); **revision 2.6 (2026-12-10): under-18 re-verification changes applied (#DL162–#DL167): four new Must stories (POL-18, AUTH-08, PRF-07, TRU-09), POL-07, POL-08, AUTH-01, AUTH-05, PRF-03, PRF-05, COM-01, TRU-07, OBS-06 and EXT-07 updated, EXT-18 closed**; EXT items remain open client/external actions
**Brief:** v2.8 (revised_product_brief.md (internal))
**Owner role:** Delivery lead
**Companion Stage 1 documents:** [architecture_overview.md](architecture_overview.md) · [adr/](adr/) · [database_design.md](database_design.md) · [user_journeys.md](user_journeys.md) · [screen_map.md](screen_map.md) · [design_system.md](design_system.md) · risk_register.md (internal) · conventions in _conventions.md (internal)

> Stage 1 produced documents only; everything built since then is logged as progress in §11.0. Table, schema and DB-role names follow [database_design.md](database_design.md) (authoritative after Stage 1 reconciliation; it extends the list in implementation_impact_assessment.md (internal)); rules set during reconciliation are tagged [Stage 1 reconciliation — proposed] and indexed in [README.md](README.md); routes, roles and module IDs follow _conventions.md (internal). Where this backlog refines a MoSCoW priority from the feature matrix (internal) (adopted, #DL45), the refinement is flagged and listed under "Decisions requiring approval".

## Summary

- **34 epics** (33 delivery epics plus EP-02 for external dependencies; EP-34 added in revision 2.8), organised by roadmap stage (§3–§10) and mapped to module IDs (§2.1).
- **294 user stories**: **228 Must**, **39 Should**, **12 Could**, **15 Won't** (in the first public release). Plus **23 external dependency items** (EXT-01–EXT-23), each marked as blocking specific stories.
- The Must count is high because the first public release carries the full brief §15 Definition of Done **and** the client's D&N first-release DoD (#DL85). Most of the Must volume is editorial, policy, content and review work rather than code. This is the main delivery risk (see risk_register.md (internal) RK-47, RK-48, RK-51).
- **Critical path** (§12): editorial lead appointment → Studio review gates → curated profile review; concept 3D commissioning → concept PoC → production models → fully developed profiles; Dragonfly external reviewers → Dragonfly sign-off; trade-mark clearance → naming gate. Each ends at the first-public-release go/no-go.
- **Release plan** (§11): internal alpha (end Stage 3) → editorial preview (end Stage 5) → closed adult beta (late Stage 7, needs approval) → **first public release** = all Must stories (after Stage 8 go/no-go) → Phase 1.x (Could and any cut Should) → later phases (Won't).

## 1. How to read this backlog

### 1.1 Fields

| Field | Meaning |
|---|---|
| **ID** | `<PREFIX>-nn`. The prefix names the epic (see §2). External dependency items use `EXT-nn` |
| **Story** | "As a … I want … so that …". Personas: *visitor* (anonymous, `anon`), *learner* (authenticated adult, `learner`), *anonymous learner* (Supabase anonymous sign-in), *editor*, *senior editor* (second approver), *policy reviewer* (an editor or senior editor acting under the information-hazard policy), *admin*, *research service* (`research_service`), *DPO*, *delivery lead*, *keyboard / screen-reader learner* |
| **Acceptance criteria (AC)** | Short testable list in the table; key stories also have Given/When/Then scenarios under their epic |
| **Pri** | MoSCoW **within the first public release** (Phase 1, adults only). **M** = release-blocking; **S** = planned for the first public release, first to be cut to Phase 1.x; **C** = Phase 1.x unless capacity allows; **W** = won't in the first release (later phase or never) |
| **Stg** | Roadmap stage (0–8) from implementation_impact_assessment.md (internal); "L" = later phase |
| **Size** | **S** ≈ fits in one sprint for one person or pair; **M** ≈ one to two sprints or several people; **L** ≈ more than two sprints, or a multi-person content programme. Sizes are relative, not estimates |
| **Depends on** | Story or EXT IDs. **BLOCKED** marks a dependency on an external party or client action that is not yet in hand |
| **Trace** | Brief section (B§), Definition of Done line (DoD-…, see §1.2), decision-log ID (DL), concern ID (C), extension-spec section (ES§), feature-matrix row (FM-B / FM-C). Other abbreviations: IIA = implementation_impact_assessment.md (internal); IA = information_architecture.md (internal); CPF = competency_and_progression_framework.md (internal); DNF = dreams_and_nightmares_framework.md (internal); U18 Bn = adult baseline item Bn in under18_requirements.md (internal); TFn = technical risk n in technical_feasibility.md (internal); Rn = market_entry_strategy.md (internal) risk; Sn = product_strategy.md (internal) risk; RK-nn = risk_register.md (internal) |

### 1.2 Definition of Done line codes (brief §15)

| Code | DoD line | Code | DoD line |
|---|---|---|---|
| DoD-EV | Evidence | DoD-X3 | D&N extension: Project Dragonfly |
| DoD-PRF | Profiles | DoD-X4 | D&N extension: challenges and achievements |
| DoD-MIL | Military and security | DoD-CS | Case studies |
| DoD-3D | 3D | DoD-AC | Academy |
| DoD-DN | Dreams & Nightmares (strand) | DoD-PS | Privacy and safeguarding |
| DoD-X1 | D&N extension: first release | DoD-A11Y | Accessibility |
| DoD-X2 | D&N extension: each concept | DoD-ACC | Accountability |
| DoD-LM | Learning measurement | DoD-NM | Naming |

The D&N extension acceptance criteria in dreams_and_nightmares_extension_spec.md (internal) §11 are referenced as **ES§11**.

### 1.3 Fixed rules every story inherits

These are not repeated in each row. A story that breaks one fails review regardless of its own AC.

1. Adults only; no user-to-user features, public profiles, leaderboards or AI chat (#DL08–#DL12). The only exceptions are company listings and enquiries, behind a switch that is off ([ADR-018](adr/ADR-018-marketplace-scope-and-switch.md)).
2. Nothing publishes without a human approval event; second approver for defence, security, medical, Nightmares, every concept and every Dragonfly stage (B§11.2 rule 6; #DL27).
3. No numerical threat, danger or ranking field anywhere in UI or schema (B§7; DoD-PRF).
4. Real military and security systems: text, diagrams and 2D only (`sensitive_system_no_3d`) (B§12–13; #DL28, #DL40).
5. Fictional concepts: persistent "SPECULATIVE CONCEPT — FICTIONAL" label; no weapon, projectile, payload-release, targeting or attack parts or animation; no resemblance to real military systems (#DL76, #DL78, #DL90).
6. Learner scores are computed and written server-side only (RLS) (DoD-AC; #DL80).
7. WCAG 2.2 AA from the first build; every 3D fact reachable in 2D (#DL43).
8. No third-party advertising SDKs (B§5.1).

## 2. Epic index

| Epic | Name (modules) | Stage | Items | M | S | C | W |
|---|---|---|---|---|---|---|---|
| EP-01 | Editorial, safety and privacy policies (`studio`, `trust`) | Stage 1 | 19 | 19 | 0 | 0 | 0 |
| EP-02 | External dependencies and client actions (blocked / blocking items) | Stages 1–8 | 23 dependency items | 0 | 0 | 0 | 0 |
| EP-03 | Delivery set-up and capacity (cross-cutting) | Stages 1–2 | 4 | 3 | 1 | 0 | 0 |
| EP-04 | Platform foundation (cross-cutting) | Stage 2 | 7 | 6 | 1 | 0 | 0 |
| EP-05 | Authentication and adult age screen (`auth`, `profile`) | Stage 2 | 8 | 7 | 1 | 0 | 0 |
| EP-06 | Security and Row Level Security (non-functional) | Stage 2, maintained to Stage 8 | 12 | 11 | 1 | 0 | 0 |
| EP-07 | Design system and label components (`packages/ui`) | Stage 2 | 12 | 11 | 1 | 0 | 0 |
| EP-08 | Editorial Studio core (`studio`) | Stage 2 | 14 | 13 | 1 | 0 | 0 |
| EP-09 | Observability and operations (non-functional) | Stage 2, extended to Stage 8 | 7 | 4 | 3 | 0 | 0 |
| EP-10 | Accessibility and performance budgets (non-functional) | Stage 2, verified in Stage 8 | 8 | 8 | 0 | 0 | 0 |
| EP-11 | Licensed-model 3D/2D proof of concept (`assets`, `packages/viewer3d`, `catalogue`) | Stage 3 | 12 | 9 | 3 | 0 | 0 |
| EP-12 | Concept 3D proof of concept (`futures`, `packages/viewer3d`) | Stage 3 | 7 | 6 | 1 | 0 | 0 |
| EP-13 | Concept asset commissioning and imagery (`assets`, `futures`, content) | Stages 2–7 (long lead) | 9 | 7 | 1 | 1 | 0 |
| EP-14 | Progressive Web App (cross-cutting) | Stages 3 and 8 | 4 | 1 | 2 | 1 | 0 |
| EP-15 | Robotics Universe catalogue (`catalogue`) | Stage 4 | 15 | 7 | 4 | 4 | 0 |
| EP-16 | Evidence model and provenance (`evidence`) | Stage 4 | 9 | 8 | 1 | 0 | 0 |
| EP-17 | Connections (`connections`) | Stage 4 | 4 | 0 | 3 | 0 | 1 |
| EP-18 | Research Engine MVP (`research-engine`) | Stage 4 | 10 | 8 | 2 | 0 | 0 |
| EP-19 | Seed catalogue and evidence content (content production) | Stage 4 | 10 | 8 | 1 | 1 | 0 |
| EP-20 | Academy and competency engine (`academy`, `packages/scoring`) | Stage 5 | 14 | 11 | 0 | 1 | 2 |
| EP-21 | Academy content and item banks (content production) | Stage 5 | 5 | 5 | 0 | 0 | 0 |
| EP-22 | Profile (`profile`) | Stage 5 | 7 | 7 | 0 | 0 | 0 |
| EP-23 | Case-study engine (`cases`, `packages/case-engine`) | Stage 6 | 9 | 8 | 0 | 0 | 1 |
| EP-24 | Case-study content (content production) | Stage 6 | 6 | 4 | 1 | 1 | 0 |
| EP-25 | D&N challenge and Project Dragonfly (`futures`, `cases`) | Stage 6 | 9 | 7 | 1 | 1 | 0 |
| EP-26 | Observatory (`observatory`) | Stage 7 | 6 | 1 | 4 | 1 | 0 |
| EP-27 | Dreams & Nightmares module (`futures`) | Stage 7 | 14 | 13 | 0 | 1 | 0 |
| EP-28 | Dreams & Nightmares content production | Stages 4–7 | 7 | 6 | 0 | 0 | 1 |
| EP-29 | Home (cross-cutting) | Stage 7 | 4 | 3 | 1 | 0 | 0 |
| EP-30 | Commercial and learning measurement | Stages 7–8 | 5 | 1 | 2 | 0 | 2 |
| EP-31 | Trust and accountability pages (`trust`) | skeleton Stage 2, content Stage 8 | 9 | 9 | 0 | 0 | 0 |
| EP-32 | Production readiness (cross-cutting) | Stage 8 | 11 | 10 | 1 | 0 | 0 |
| EP-33 | Explicitly out of the first public release (cross-cutting) | Later phases or never | 7 | 0 | 0 | 0 | 7 |
| EP-34 | Be ready: readiness hub and paths (`ready`, `academy`, `cases`) — Revision 2.8 | Stage 2 slices after the first profiles, then Stages 5–7 | 10 | 7 | 2 | 0 | 1 |
| **Total** | 34 epics | | **294 stories + 23 dependency items** | **228** | **39** | **12** | **15** |

### 2.1 Module coverage

| Module ID | Epics |
|---|---|
| `auth` | EP-05 |
| `profile` | EP-05, EP-22 |
| `catalogue` | EP-11 (2D template), EP-15, EP-19 |
| `evidence` | EP-16, EP-19 |
| `connections` | EP-17 |
| `assets` | EP-11, EP-12, EP-13, EP-19 |
| `futures` (Dreams & Nightmares) | EP-12, EP-13, EP-25, EP-27, EP-28 |
| `cases` | EP-23, EP-24, EP-25 |
| `academy` | EP-20, EP-21 |
| `observatory` | EP-26 |
| `ready` (Be ready, Revision 2.8) | EP-34 |
| `studio` | EP-01, EP-08 |
| `research-engine` | EP-18 |
| `trust` | EP-01, EP-31 |
| Cross-cutting (platform, security, design system, observability, accessibility, performance, PWA, delivery) | EP-03, EP-04, EP-06, EP-07, EP-09, EP-10, EP-14, EP-29 (Home), EP-30, EP-32 |
| External dependencies | EP-02 |
| Explicitly out of the first release | EP-33 |

Packages: `packages/scoring` (EP-20), `packages/case-engine` (EP-23), `packages/viewer3d` (EP-11, EP-12), `packages/ui` (EP-07), `packages/content-schema` (EP-04), `packages/research-engine` (EP-18).

---

## 3. Stage 1: architecture and policies

Stage 1 produced the document set; its **policy** output is the epic below and is still being finished while Stage 2 and later work proceed (status in §11.0a). Policies are drafted in Stage 1, published as public pages in EP-31 and signed off in Stage 8. The roadmap moved them here because the review workflow is the product's safety system (implementation_impact_assessment.md (internal), Conclusion).

### EP-01 Editorial, safety and privacy policies (`studio`, `trust`) — Stage 1

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| POL-01 | As an **editor** I want a written editorial and content policy so that every claim, label and publication decision follows one standard | Covers claim requirements (source, verbatim span, evidence class, confidence band, last-verified date), publication thresholds by confidence, "conflicts shown, not smoothed", same standard for every country of origin, non-affiliation; approved by editorial lead; versioned | M | 1 | M | EXT-04 | B§11.2; DoD-EV; DL37 |
| POL-02 | As a **policy reviewer** I want an information-hazard policy with a written uplift test and checklist so that misuse content stays at capability class, motive, consequence and governance | Uplift question verbatim from DNF; four concept-specific prompts (ES§10); "yes" or "unsure" escalates; per-stage application for Dragonfly; reviewer and rationale recorded in `reviews`; external content-policy review scheduled | M | 1 | M | EXT-12 (sign-off) | B§9, §13; DoD-DN, DoD-X2, DoD-X3; DL27, DL84; C10, C11 |
| POL-03 | As a **senior editor** I want the military and security content policy operationalised so that real systems appear only as policy-level text, diagrams and 2D | Brief §13 rules 1–9 as checklist; `policy_level_only`, `defence_variant`, `sensitive_system_no_3d` flag semantics defined; diagram whitelist (autonomy levels, control structures, governance); X10D sub-entry and real programmes in concept Technology Foundations covered | M | 1 | S | POL-02 | B§13; DoD-MIL; DL28; C11, C36 |
| POL-04 | As a **learning designer** I want a case-study policy and an external dual-use red-team plan so that cases teach decisions without operational content | Civil framing; learner roles; prohibited content list (detection, tracking, interception, circumvention); red-team scope, reviewers, timing (before first case release); allegation and real-incident rules | M | 1 | S | POL-02 | B§10.1; DoD-CS; DL27, DL29, DL30; C11, C37 |
| POL-05 | As an **editor** I want a concept content policy so that every speculative concept separates real foundations from fiction | Five tiers and mapping (#DL77); labelling surfaces table (ES§5); 3D universal and per-concept prohibitions (ES§7.3); imagery rules (#DL79); creation gate; balance rule B4 (concept = one *Mixed* item) | M | 1 | M | POL-02 | B§9.1, §12; DoD-X2; DL74–DL79, DL86 |
| POL-06 | As a **policy reviewer** I want a Project Dragonfly case-study policy so that the flagship case prevents harm and never models an attack | Client exclusions list verbatim; fictional people, places, institutions; harm averted, never executed; principle-level sources from published public guidance only; content note with skip and support signposting; external reviewer profiles (protective-security practitioner, safeguarding or mental-health adviser) | M | 1 | S | POL-02 | B§9.1; DoD-X3; DL84; C47, C57 |
| POL-07 | As the **DPO** I want a DPIA containing a documented likely-to-be-accessed (LTBA) assessment so that the adult-only MVP is defensible under UK GDPR and DUAA s.81 | LTBA factors assessed incl. gamification, badges and STEM appeal with justification; decision and evidence recorded against the ICO "more than a de minimis or insignificant number of children" test; review triggers defined; **(Rev 2.6, #DL162)** a low-risk processing assessment (no U2U, leaderboards, AI chat or profiling; minimal data) and a record of the Children's Code-conformant defaults applied to all users (ADR-015 list); escalation rule to stronger age assurance on child-use signals or before any higher-risk feature; DPIA covers anonymous sign-in, analytics, learner scoring, Research Engine LLM processing; counsel review requested | M | 1 | M | EXT-02, EXT-03, EXT-07 (sign-off) | B§5.1; DoD-PS; DL08, DL61; C05, C06; U18 B1–B4 |
| POL-08 | As the **DPO** I want an age-screen, child-signal monitoring and underage-account removal procedure so that self-declaration is one layer, not the only safeguard | Neutral DOB screen spec (no cut-off hint, no yes/no), documented as one layer and a record, not the control that keeps children out (#DL162); signals list (complaints, holiday/after-school usage peaks, content of support emails); removal SLA with **immediate deletion, no grace window** once an account is identified as underage (#DL165); re-assessment trigger for LTBA | M | 1 | S | POL-07 | B§5.1; DoD-PS; DL08; U18 B5–B6 |
| POL-09 | As a **visitor** I want a published corrections policy so that I know how errors are reported, fixed and logged | Reporting route (form, not U2U); triage SLA; correction vs clarification vs update definitions; public log fields; notification of re-verified entries on Home and Observatory | M | 1 | S | POL-01 | B§11.2 rule 7; DoD-ACC; DL38 |
| POL-10 | As an **asset reviewer** I want the asset licence register and provenance log designed so that no 2D, 3D or concept asset ships without a complete record | Fields per B§12 licence row, `assets_2d` fields per B§13 rule 3, `asset_provenance_log` fields per ES§7.4; completeness rules expressible as build checks; source priority and never-use list | M | 1 | S | — | B§12, §13; DoD-3D, DoD-MIL, DoD-X2; DL40, DL79; C12, C13, C49 |
| POL-11 | As an **editor** I want an autonomy evidence rubric with worked examples so that autonomy mode and human involvement are assigned consistently | Six-step scale applied per mode and context; teleoperation disclosure rule; ≥ 3 worked examples (e.g. Overland ULTRA, Optimus, Waymo); inter-editor agreement check on 5 profiles | M | 1 | S | — | B§7 A1, A4; DoD-PRF; DL18 |
| POL-12 | As a **visitor** I want an independence, sponsorship and funding-disclosure policy so that I can judge whether content is neutral | No sponsorship from manufacturers of profiled robots or defence vendors; advisory not co-branding; funding sources disclosed on About | M | 1 | S | EXT-04 | B§11.2 rule 8; DL39; C34 |
| POL-13 | As a **senior editor** I want an allegations and contested-claims procedure so that disputed claims never read as fact | "Allegation, disputed" label rules; legal review trigger; right-of-reply note; no identification of private individuals | M | 1 | S | EXT-11 (sign-off) | B§11.2 rule 5; DoD-EV; DL30; C32, C37 |
| POL-14 | As a **visitor** I want a published re-verification schedule so that "continuously researched" means something checkable | Intervals by property volatility (6 / 12 / 36 months); public wording "every claim dated and re-verified on a published schedule"; overdue display rule | M | 1 | S | POL-01 | B§11.2 rule 3; DoD-EV; DL20; C18 |
| POL-15 | As an **editor** I want an AI-imagery and provenance policy so that generated images are never mistaken for evidence | Visible label text; never on real-robot profiles; C2PA/IPTC where feasible; generator terms-of-service check; no photorealistic real people or venues; human-contribution log | M | 1 | S | EXT-09 (sign-off) | B§9.1; DoD-X2; DL79; C48, C49, C50 |
| POL-16 | As the **product lead** I want adult-only marketing and claims rules so that marketing does not create child appeal or over-claims | 18+ targeting; no mascots, school-holiday or teen-influencer campaigns; no "first/only" claims until DL51 sweep; "aligned with" not "compliant/certified"; ranks are not professional qualifications; no public use of "RobotID" before clearance | M | 1 | S | — | B§5.1, §16; DoD-NM; DL14, DL46, DL51, DL60; C35 |
| POL-17 | As the **tech lead** I want an accessibility policy and reference-device list so that accessibility and 3D budgets are tested against fixed targets | WCAG 2.2 AA + SC 2.3.3; named reference devices (e.g. Snapdragon 7-series Android, iPhone 12/13, low-end laptop); assistive tech matrix (NVDA, VoiceOver iOS/macOS, keyboard only) | M | 1 | S | — | B§12; DoD-A11Y, DoD-3D; DL43; C16, C17 |
| POL-18 | As the **DPO** I want a data-protection complaints procedure so that DUAA s.103 (DPA 2018 s.164A, in force 19 Jun 2026) is met | Electronic submission without an account (S-34 `#complaint`, Profile → Data); acknowledgement of receipt within 30 days (automatic reference on submit); response without undue delay with an internal target; every complaint logged in `account.data_subject_requests`; escalation and overdue rules; privacy notice names the Information Commission as the next step; owner and training | M | 1 | S | POL-07 | U18 B10; #DL164, #DL167; DoD-PS |
| POL-19 | As the **editorial lead** I want a readiness content policy so that readiness pages protect people without teaching harm | Protective-only rule (no disabling, jamming, capturing, hacking or attacking robots or drones); conflict content at awareness level with official civil-protection sources; jurisdiction notes (UK first) for legal content; policy review required for Home and Conflict content; urgency only where evidence supports it; no person or job scores (Revision 2.8) | M | 2 | S | POL-01 | #DL172, #DL173 |

```gherkin
Scenario: POL-02 uplift test escalates uncertainty
  Given a Nightmare perspective draft for PROJECT SWARM
  When the policy reviewer answers the uplift question "unsure"
  Then the item cannot move to SecondApproval
  And the escalation, reviewer and rationale are stored in reviews

Scenario: POL-07 LTBA review trigger
  Given the LTBA decision "children not likely to access" is recorded
  When child-use signals cross a documented threshold (e.g. underage removals in a month)
  Then the DPO is alerted and the LTBA is re-opened within the SLA in the procedure
```

### EP-02 External dependencies — Stages 1–8

Some stories depend on work outside the delivery team: legal and data-protection review,
trade-mark clearance, external expert and red-team reviews, and asset licences. These are
tracked internally as `EXT-nn` items; a story marked **BLOCKED: EXT-nn** waits for one of them.

### EP-03 Delivery set-up and capacity (cross-cutting) — Stages 1–2

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| DEL-01 | As the **delivery lead** I want a staffing plan that sizes editorial, learning-design, policy-review and 3D capacity so that the binding resource (editors, not developers) is funded | Roles and FTE per stage; second-approver pool ≥ 2 senior editors; named policy reviewer; learning designer; 3D lead plus studio; approved by client | M | 1 | S | EXT-04 | IIA "Net effect"; C56; S16 |
| DEL-02 | As the **delivery lead** I want Definitions of Ready and Done per item type (code story, content item, asset, policy) so that content and code are accepted on the same evidence | DoR includes policy flags and review path known; content DoD mirrors brief §15 lines; asset DoD includes licence + provenance + budget | M | 1 | S | — | B§15; DL44 |
| DEL-03 | As the **delivery lead** I want a content production tracker with throughput metrics so that editorial capacity problems show up before release dates | Per item: state in review workflow, reviewer, days in state, blocked-by EXT; weekly burn-up per content stream (profiles, concepts, items, cases) | M | 2 | S | STU-01 | C56; RK-48 |
| DEL-04 | As the **delivery lead** I want a fortnightly risk and dependency review against the risk register so that EXT items are chased before they block | Cadence agreed; EXT status updated; top-10 risks reviewed; escalation thresholds applied | S | 1 | S | — | risk_register.md |

---

## 4. Stage 2: foundation and Editorial Studio core

### EP-04 Platform foundation (cross-cutting) — Stage 2

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| PLT-01 | As a **developer** I want the pnpm monorepo with `apps/web` and the six packages so that modules share types and logic without duplication | Layout per _conventions.md (internal) incl. `tools/` (asset pipeline, schema lint; Stage 1 addition); TypeScript strict; package boundaries linted (e.g. `scoring` has no I/O) | M | 2 | S | — | B§14; DL44 |
| PLT-02 | As a **developer** I want CI on GitHub Actions (typecheck, lint, unit, integration, e2e, build checks) so that no change merges without passing gates | Required checks on main; build-check slots for SEC-02, SEC-08, SEC-12, POC-07, C3D-07, A11Y-01, PERF-01 | M | 2 | M | PLT-01 | DL44 |
| PLT-03 | As a **developer** I want dev, staging and production Supabase projects (production on Pro) with a migration workflow so that schema changes are reviewed and repeatable | Migrations in `supabase/`; staging mirrors prod config; Free tier never used for public traffic | M | 2 | S | — | B§14; technical_feasibility.md |
| PLT-04 | As a **developer** I want DB types generated into `packages/content-schema` with zod schemas so that server actions validate inputs against the schema | Typegen in CI; drift fails build | M | 2 | S | PLT-03 | [database_design.md](database_design.md) |
| PLT-05 | As a **developer** I want the core schema migrated per [database_design.md](database_design.md) so that every module builds on the authoritative tables | Schemas and tables per database_design.md (`account`, `content`, `learning`, `editorial`, `staging`, `ops`; table-free `public` for views/RPC wrappers); RLS enabled on every table (SEC-01) | M | 2 | L | PLT-03, SEC-01 | DL17 |
| PLT-06 | As a **developer** I want preview deployments per pull request so that editors and reviewers can check changes before merge | Preview uses staging data only; no production secrets | S | 2 | S | PLT-02 | — |
| PLT-07 | As a **developer** I want seed and fixture data (incl. test accounts per role) so that RLS tests and demos run reproducibly | Seed contains no real personal data; test credentials only in seed files | M | 2 | S | PLT-05 | — |

### EP-05 Authentication and adult age screen (`auth`, `profile`) — Stage 2

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| AUTH-01 | As a **visitor** I want to sign up with 18+ terms and a neutral date-of-birth screen so that the adults-only terms are recorded as one layer of the LTBA evidence without signalling the cut-off (the screen is not the control that keeps children out, #DL162) | DOB entry without "Are you 18?"; no cut-off shown; under-18 result shows neutral refusal, stores no DOB, and sets a short-lived block; screen precedes any session (incl. anonymous) and is also passed by staff invitees; outcome only in `account.age_screen_records` [Stage 1 reconciliation — proposed]; terms and optional choices recorded in `account.consent_records` | M | 2 | M | POL-08 | B§5.1; DoD-PS; DL08; U18 B5 |
| AUTH-02 | As a **learner** I want to sign in and out securely so that my progress is private | Email-based sign-in; session cookies HttpOnly/Secure; `/auth/callback` handles errors | M | 2 | S | PLT-03 | DoD-PS |
| AUTH-03 | As an **anonymous learner** I want to try quizzes without an account and keep progress if I later sign up so that I can start with minimal data | Supabase anonymous sign-in; age screen shown before any anonymous progress is stored; upgrade preserves rows; RLS distinguishes `is_anonymous` | S | 2 | M | AUTH-01, SEC-01, POC-11 | FM-B Profile; C38; U18 B11 |
| AUTH-04 | As an **admin** I want to assign staff roles (`editor`, `senior_editor`, `admin`) so that Studio access follows least privilege | Three roles plus capability flags (`creation_approval` = editorial lead, `policy_review`, `asset_review`, `learning_design`, `artefact_review`) in `editorial.staff_roles`; changes logged in `editorial.change_events`; no self-elevation; staff MFA required (AUTH-07); UI at `/studio/admin/roles` | M | 2 | S | SEC-09 | _conventions.md Roles |
| AUTH-05 | As the **DPO** I want an underage-account removal workflow so that suspected minors are removed promptly and the event is recorded | Flag from support or signal; prompt admin review; once identified as underage, account and personal data deleted **immediately with no grace window** (`ops.remove_underage_account()`, never `pending_deletion`; #DL165); anonymised count feeds LTBA monitoring | M | 2 | S | POL-08, AUTH-04 | DoD-PS; DL08; U18 B6 |
| AUTH-06 | As a **visitor** I want no public display names, profile pages or user-visible content from other users so that the service stays outside OSA user-to-user scope | No route renders one user's content to another; build test asserts no public profile route; no username field | M | 2 | S | — | B§5.1; DoD-PS; DL09; C07 |
| AUTH-07 | As an **admin** I want MFA enforced for staff roles so that Studio publication cannot be hijacked with a stolen password | Staff without MFA cannot reach `/studio/**`; recovery procedure documented | M | 2 | S | AUTH-04 | SEC |
| AUTH-08 | As an **admin** I want a rights-request and DP-complaints triage queue in `/studio/admin/accounts` so that statutory deadlines are met and logged | Tabs for requests and complaints (ST-16); each row shows reference, received date and deadline (complaint acknowledgement 30 days; explicit erasure one month, extension recorded with reason); log email/post items (`account.log_dp_request()`); status changes logged in `editorial.change_events`; daily overdue alerts (`ops.flag_overdue_dp_requests()`); complaint text visible only here | M | 2 | S | AUTH-04, POL-18 | U18 B10, B13; #DL164, #DL165; DoD-PS |

```gherkin
Scenario: AUTH-01 neutral age screen refuses under-18 sign-up
  Given a visitor on /auth/sign-up
  When they enter a date of birth that makes them under 18
  Then the account is not created
  And no date of birth is stored
  And the message does not state the age threshold
  And repeating sign-up in the same session is blocked for the configured period

Scenario: AUTH-05 underage account removed without a grace window
  Given an admin has confirmed that an account belongs to someone under 18
  When the admin removes it
  Then the account and its learning data are erased in the same transaction
  And the account never enters pending_deletion, so signing in cannot restore it
  And an ops.underage_account_removals row is written without identifiers

Scenario: AUTH-08 complaint acknowledgement deadline
  Given a data-protection complaint was received 25 days ago and has not been acknowledged
  When the daily overdue job runs
  Then the complaint is flagged on the admin queue before the 30-day deadline

Scenario: AUTH-03 anonymous progress carries over
  Given an anonymous learner with three completed retrieval quizzes
  When they complete sign-up with an 18+ date of birth
  Then their quiz attempts and competency evidence belong to the new account
  And no other anonymous session can read them
```

### EP-06 Security and Row Level Security (non-functional) — Stage 2, maintained to Stage 8

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| SEC-01 | As the **tech lead** I want default-deny RLS on every table so that data is exposed only through explicit policies | Migration lint fails if a table lacks RLS or policies; policies per role documented in [database_design.md](database_design.md) | M | 2 | M | PLT-03 | B§14; DL44 |
| SEC-02 | As the **tech lead** I want an automated RLS test suite run in CI for every role (`anon`, anonymous learner, `learner`, `editor`, `senior_editor`, `admin`, `research_service`, `scoring_service`, `pub_view_owner`) so that a policy regression fails the build | Positive and negative tests per table and role; cross-user read/write attempts fail; runs on every migration change | M | 2 | M | SEC-01, PLT-07 | DoD-PS; C38 |
| SEC-03 | As a **learner** I want my scores, badges and achievements writable only by server-side functions so that progression cannot be forged from the client | No insert/update grants for `learner` on `quiz_attempts` scoring fields, `competency_evidence`, `rubric_scores`, `user_badges`, `user_special_achievements`, `user_progress`; tests prove client writes fail | M | 2 | S | SEC-01 | DoD-AC, DoD-X4; DL80 |
| SEC-04 | As the **tech lead** I want `research_service` restricted to staging tables so that the Research Engine can never publish | Grants only on discovery, snapshot, draft claim and review-packet tables; attempt to write `publication_events` or published views fails in test | M | 2 | S | SEC-01 | B§11.1; DL37 |
| SEC-05 | As a **visitor** I want public pages to read only published, preferred claims through a view so that drafts never leak | Public view filters `status = published`, `rank = preferred`; `anon` has no grant on base tables | M | 2 | S | SEC-01 | B§11.1; IIA |
| SEC-06 | As the **tech lead** I want secrets management, CSP and security headers so that common web attacks are mitigated | CSP without third-party script origins; HSTS; secrets only in platform vault; service-role key never in client bundle (CI check) | M | 2 | S | PLT-02 | — |
| SEC-07 | As the **tech lead** I want dependency, secret and static-analysis scanning in CI so that known vulnerabilities are caught early | Scans block on high severity; weekly report | M | 2 | S | PLT-02 | — |
| SEC-08 | As the **DPO** I want a CI check that no third-party advertising or tracking SDK enters the bundle so that the adult-only privacy baseline holds | Allow-list of network origins; build fails on unknown tracker domains | M | 2 | S | PLT-02 | B§5.1; DoD-PS |
| SEC-09 | As a **senior editor** I want an append-only audit log of editorial and admin actions so that every publication and role change is attributable | Insert-only; actor, action, object, before/after hash, time; not editable by admins. Implemented by `editorial.change_events`, `reviews`, `publication_events`, `account.data_subject_requests`, `ops.job_runs` (no separate `audit` schema; database_design.md §11) | M | 2 | S | SEC-01 | B§11.1 ("every publication is an event") |
| SEC-10 | As the **delivery lead** I want an external penetration test before the first public release so that vulnerabilities are found before users are exposed | Scope incl. auth, RLS, Studio, Edge Functions; high findings fixed before release | M | 8 | M | PRD-11 | — |
| SEC-11 | As the **tech lead** I want rate limiting on auth, quiz-attempt and correction-request endpoints so that abuse and enumeration are throttled | Limits configured and tested; held-out item attempt limits enforced server-side (ACA-03) | S | 2 | S | — | — |
| SEC-12 | As the **product lead** I want a schema guard that rejects any threat, danger or risk-score column so that the no-threat-score rule is enforced mechanically | Migration lint with deny-list of column names and numeric "score" fields outside learner tables; documented exception list | M | 2 | S | PLT-02 | B§7; DoD-PRF |

```gherkin
Scenario: SEC-02 learner cannot read another learner's evidence
  Given learner A and learner B each with competency_evidence rows
  When learner A queries competency_evidence without a filter
  Then only learner A's rows are returned

Scenario: SEC-03 client cannot award a badge
  Given an authenticated learner session
  When the client attempts to insert into user_badges
  Then the request is rejected by RLS
  And no row is created
```

### EP-07 Design system and label components (`packages/ui`) — Stage 2

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| DS-01 | As a **learner** I want consistent, accessible base components and tokens so that every module looks and behaves predictably | Tokens per [design_system.md](design_system.md); AA contrast in light and dark; 24 px minimum targets; focus visible; no product name baked into assets until PRD-06 | M | 2 | M | — | DoD-A11Y; DL43 |
| DS-02 | As a **learner** I want a maturity label (Existing / Emerging / Speculative) on every robot and claim so that I can tell what exists today | Text plus icon, never colour alone; tooltip explains rule | M | 2 | S | DS-01 | B§8; DoD-PRF; DL19 |
| DS-03 | As a **learner** I want evidence-class, confidence-band and last-verified chips on every claim so that I can judge how sure anyone can be | Chips render from claim fields; "Unverified" variant; link to source and span | M | 2 | S | DS-01 | B§11.2; DoD-EV |
| DS-04 | As a **learner** I want futures-class and valence labels on D&N pieces so that I know what kind of future I am reading | Futures class + valence + maturity; no red/green or alarm palette | M | 2 | S | DS-01 | B§9; DoD-DN; DL26 |
| DS-05 | As a **learner** I want a classification-tier chip and pinned legend so that I can separate real foundations from fiction | Five tiers; chip text + icon; legend component reused in 3D side panel | M | 2 | S | DS-01 | ES§4; DoD-X2; DL77 |
| DS-06 | As a **learner** I want a persistent "SPECULATIVE CONCEPT — FICTIONAL" banner, frame and watermark so that concept content cannot be mistaken for an evidence profile | Banner in page header; distinct frame and palette; watermark variant for canvas and images; cannot be dismissed | M | 2 | S | DS-01 | ES§5; DoD-X2; DL76 |
| DS-07 | As a **learner** I want an "AI-generated illustration — speculative concept" caption component so that generated images are always disclosed | Caption required prop on concept image component; build fails if missing | M | 2 | S | DS-01 | DL79; DoD-X2 |
| DS-08 | As a **learner** I want a content note with skip route and support signposting so that I can choose whether to engage with distressing material | States topic; skip link to next safe section; signposting links; not framed as "trigger warning" | M | 2 | S | DS-01 | B§9.1; DoD-X3; C57 |
| DS-09 | As a **learner** I want non-affiliation and fidelity labels ("Derived from open model" / "Illustrative asset: not an official model") so that I don't infer endorsement | Shown on every profile and 3D view | M | 2 | S | DS-01 | B§11.2 rule 10, §12; DoD-PRF, DoD-3D; C14 |
| DS-10 | As a **learner** I want "n.p.d." and side-by-side conflict components so that missing and conflicting data are visible, not hidden | Conflict shows both sources with page dates | M | 2 | S | DS-03 | B§11.2 rule 4; DoD-EV; C20 |
| DS-11 | As a **learner** I want a "policy-level entry" notice for military, security and defence-variant content so that the scope limit is explicit | Notice and maturity label; "research concluded" variant | S | 2 | S | DS-01 | B§13 rule 5; DoD-MIL |
| DS-12 | As a **keyboard / screen-reader learner** I want label components exposed with accessible names so that labels are not visual-only | Axe clean; screen-reader text reads label and meaning | M | 2 | S | DS-02–DS-11 | DoD-A11Y |

### EP-08 Editorial Studio core (`studio`) — Stage 2

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| STU-01 | As an **editor** I want a shared review-workflow state machine (Draft → AutomatedChecks → EditorialReview → PolicyReview → SecondApproval → ExternalReview → Approved → Published → DueForReview) so that every content type follows the same gates | States and transitions per ES§10 and [user_journeys.md](user_journeys.md); illegal transitions rejected server-side; every transition is an event | M | 2 | L | PLT-05, SEC-09 | B§11; DoD-EV; DL37 |
| STU-02 | As a **senior editor** I want a second-approver gate that cannot be satisfied by the author or first approver so that sensitive content gets independent review | Required when `second_approval_required` flag set (defence, security, medical, Nightmare, concept, challenge, Dragonfly stage, real-incident case); same user cannot approve twice | M | 2 | M | STU-01 | B§11.2 rule 6; DoD-MIL, DoD-DN, DoD-X2; DL27 |
| STU-03 | As a **policy reviewer** I want an information-hazard checklist and uplift-test form attached to items so that the decision and rationale are recorded | Form per POL-02; "yes"/"unsure" returns to Draft; stored in `reviews` | M | 2 | S | STU-01, POL-02 | DoD-DN, DoD-X2, DoD-X3; DL27 |
| STU-04 | As an **editor** I want review packets that show each proposed claim with its source snapshot and highlighted verbatim span so that I can approve quickly and safely | Span highlighted in snapshot; mismatch flagged; evidence class and confidence editable; reject with reason | M | 2 | M | STU-01 | B§11.1; DoD-EV |
| STU-05 | As a **senior editor** I want profile versions and publication events to be immutable so that published history can always be reconstructed | `profile_versions` immutable; superseded values keep start/end dates | M | 2 | S | STU-01 | B§11.1; DoD-EV |
| STU-06 | As an **editor** I want to log a correction against a published item so that the public corrections log updates automatically | Correction record links item, change, reason, date; appears on `/corrections` and Observatory | M | 2 | S | STU-05 | B§11.2 rule 7; DoD-ACC |
| STU-07 | As an **asset reviewer** I want 2D and 3D licence registers with completeness checks so that assets cannot be attached to pages without full records | `assets_3d`, `assets_2d`, `asset_licences` UI; publish blocked on incomplete record | M | 2 | M | POL-10 | B§12–13; DoD-3D, DoD-MIL; DL40 |
| STU-08 | As the **editorial lead** I want a creation-approval gate for new speculative concepts so that no concept is drafted or published without a human decision | ConceptProposal → CreationApproval (approved/rejected, logged, named approver) before Draft exists | M | 2 | S | STU-01 | ES§10; DoD-X2; DL72 |
| STU-09 | As an **editor** I want a concept editor with tiered elements, perspectives and automated publication checks so that untiered or unsourced content cannot publish | Blocks: element without tier; non-fictional element without verified span; HE element without `extrapolated_from`; hotspot without element; missing perspective; missing safeguard box; unverified snippet source | M | 2 | L | STU-08, DS-05 | ES§4, §10; DoD-X2; DL77 |
| STU-10 | As an **asset reviewer** I want a concept asset register with provenance log and prohibition checklist so that every concept asset version is reviewed | `concept_assets` + `asset_provenance_log` fields; likeness and real-military resemblance check; content policy check; uplift review link | M | 2 | M | STU-07, POL-10 | ES§7.4; DoD-X2; DL78, DL79 |
| STU-11 | As a **senior editor** I want to set and audit content-policy flags (`sensitive_system_no_3d`, `policy_level_only`, `defence_variant`, `second_approval_required`, `content_note`, `info_hazard_reviewed`, `fictional_concept`, `ai_generated_media`) so that build and render rules can rely on them | Flags change only through Studio with audit; build checks consume them | M | 2 | S | STU-01 | IIA content policy flags |
| STU-12 | As a **senior editor** I want to unpublish or roll back an item with a recorded reason so that harmful or wrong content can be withdrawn fast | Unpublish within one action; public page shows withdrawal notice; event logged | S | 2 | S | STU-05 | DoD-ACC |
| STU-13 | As an **editor** I want a due-for-review queue driven by the re-verification schedule and linked-claim changes so that stale claims and affected concepts are re-checked | Overdue items sorted by due date; concept goes to DueForReview when a foundation claim changes | M | 4 | S | EVD-04 | B§11.2 rule 3; ES§10; DL20 |
| STU-14 | As a **senior editor** I want an external-review record (reviewer, scope, date, outcome, attachment) required for flagged items so that Dragonfly and first-concept publication cannot skip external review | Approved state unreachable without signed record when `external_review_required` | M | 2 | S | STU-01 | DoD-X3; DL27, DL84 |

```gherkin
Scenario: STU-02 author cannot be second approver
  Given a NIGHTMARE perspective authored by editor E and approved by senior editor S1
  When senior editor S1 attempts the second approval
  Then the action is refused
  And only a different senior editor can move it to Approved

Scenario: STU-09 untiered element blocks publication
  Given a CHRYSALIS concept draft with one element lacking a classification tier
  When the editor submits it
  Then AutomatedChecks fails and returns the draft with the failing element listed
```

### EP-09 Observability and operations (non-functional) — Stage 2, extended to Stage 8

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| OBS-01 | As the **tech lead** I want structured logs and error tracking with personal data scrubbed so that failures are diagnosable without privacy risk | Request IDs; PII scrubbing tested; provider on allow-list (SEC-08); retention documented in DPIA | M | 2 | S | POL-07 | DoD-PS |
| OBS-02 | As the **tech lead** I want uptime and synthetic checks on key journeys so that outages are detected before users report them | Home, profile page, sign-in, quiz submit, Studio login | S | 2 | S | — | — |
| OBS-03 | As the **delivery lead** I want egress, storage and Edge-invocation dashboards with budget alerts so that cost overruns (especially GLB egress) are caught early | Alerts at 50/80/100% of Supabase Pro quotas and CDN budget | M | 3 | S | — | B§14; C39; R11 |
| OBS-04 | As the **tech lead** I want first-party real-user Web Vitals and 3D frame-time telemetry so that performance budgets are monitored in production | No third-party script; sampled; device class bucketed | S | 3 | S | PERF-01 | B§12 |
| OBS-05 | As the **admin** I want backups, point-in-time recovery and a tested restore so that data loss is recoverable | Restore drill completed in staging before release | M | 2 | S | PLT-03 | — |
| OBS-06 | As the **delivery lead** I want an incident runbook including content incidents (harmful publication, mislabelled fiction, data breach) so that the team responds consistently | Runbook covers unpublish (STU-12), Information Commission breach-reporting timeline (the ICO until 30 Sep 2026; #DL167), comms owner | M | 8 | S | STU-12 | DoD-ACC |
| OBS-07 | As an **editor** I want Research Engine job health visible in Studio so that failed ingestion does not silently create staleness | Queue depth, failures, last run per source | S | 4 | S | RE-09 | C18 |

### EP-10 Accessibility and performance budgets (non-functional) — Stage 2, verified in Stage 8

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| A11Y-01 | As a **keyboard / screen-reader learner** I want automated accessibility checks on every page in CI so that regressions are caught before merge | axe (or equivalent) on key routes; zero serious/critical violations to merge | M | 2 | S | PLT-02 | DoD-A11Y; DL43 |
| A11Y-02 | As a **keyboard / screen-reader learner** I want on-screen non-drag controls, a keyboard hotspot list and an HTML spec panel in every 3D view so that I can reach every fact without dragging | SC 2.5.7 and 2.5.8 met; hotspot list mirrors 3D hotspots; focus order logical | M | 3 | M | POC-09 | B§12; DoD-3D, DoD-A11Y; C17 |
| A11Y-03 | As a learner sensitive to motion I want reduced-motion respected everywhere (no auto-rotate, key-frame alternative for animations) so that animations never harm me | `prefers-reduced-motion` honoured; SC 2.3.3; toggle in settings | M | 2 | S | DS-01 | DoD-3D; ES§7.2 |
| A11Y-04 | As a **learner** I want a 2D equivalent for every 3D view, configuration and hotspot so that 3D is never the only route to a fact | Automated check: every hotspot element has a 2D anchor; every configuration has a 2D illustration | M | 3 | M | AST-05 | DoD-3D, DoD-X2; DL43 |
| A11Y-05 | As a **keyboard / screen-reader learner** I want accessible graph and case-study interactions (list/tree fallback; step log; pause) so that Connections and Case Studies are usable without a pointer | Fallbacks implemented; screen-reader pass | M | 4 | M | CON-02, CSE-05 | DoD-A11Y; C17 |
| PERF-01 | As a **learner** on a mid-range phone I want web performance budgets enforced in CI so that pages stay fast | Budgets for LCP, INP, CLS and JS per route agreed in [architecture_overview.md](architecture_overview.md); CI fails on regression beyond tolerance | M | 2 | S | PLT-02 | — |
| PERF-02 | As the **tech lead** I want a 3D asset budget gate in the asset pipeline so that no GLB exceeds the measured device budget | Triangle, draw-call, texture and file-size limits from POC-03; build fails above limit; per-asset results stored | M | 3 | S | POC-03 | B§12; DoD-3D |
| PERF-03 | As the **delivery lead** I want GLBs and large media served through a CDN with long-lived cache headers so that egress cost and latency stay low | Immutable, content-hashed URLs; cache hit-rate reported (OBS-03) | M | 3 | S | POC-02 | C39; R11 |

---

## 5. Stage 3: 3D and 2D proof of concept

The PoC must settle the open technical questions in technical_feasibility.md (internal) ("What the Stage 3 3D proof-of-concept must validate") **and** the Revision 2.2/2.3 additions: one commissioned concept model with an animated configuration rig (CHRYSALIS), a DRAGONFLY model test and a SWARM instancing/LOD test, on the same reference devices as Unitree G1, Spot and Franka FR3.

### EP-11 Licensed-model 3D/2D proof of concept (`assets`, `packages/viewer3d`, `catalogue`) — Stage 3

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| POC-01 | As the **tech lead** I want an end-to-end conversion pipeline for Unitree G1, Spot and Franka FR3 so that licensed models become web-ready GLBs with their licence records | URDF/MJCF → GLB with named joint nodes preserved; LICENSE/NOTICE and change statement emitted automatically; per-model LICENSE file governs; record created in `asset_licences` | M | 3 | M | STU-07, EXT-10 (review) | B§12; DoD-3D; DL40; C13 |
| POC-02 | As the **tech lead** I want Meshopt vs Draco and KTX2 (ETC1S/UASTC) settings measured so that compression defaults are evidence-based | File size, decode time and GPU memory per model reported | M | 3 | S | POC-01 | technical_feasibility.md |
| POC-03 | As the **tech lead** I want device budgets measured on reference devices for all six PoC models (G1, Spot, FR3, CHRYSALIS, DRAGONFLY, SWARM) so that the unvalidated 50k–150k triangle assumption is replaced by measured budgets | FPS, memory, time to first render, thermal behaviour, demand vs continuous frameloop; results table published to [architecture_overview.md](architecture_overview.md) | M | 3 | M | EXT-16, POC-01, C3D-01–C3D-03 | B§12; DoD-3D; C16, C52 |
| POC-04 | As a **learner** on a weak device I want adaptive quality (PerformanceMonitor, DPR regression, LOD) so that 3D stays usable | Thresholds tuned from POC-03; fallback to 2D offered when budget cannot be met | M | 3 | S | POC-03 | C16; R10 |
| POC-05 | As the **tech lead** I want WebGL as default with WebGPU behind a capability check so that iOS/Android fragmentation does not break the viewer | Tested on iOS 26 Safari, Android Chrome, desktop; fallback verified | S | 3 | S | POC-01 | R10; TF7 |
| POC-06 | As a **learner** I want one labelled illustrative-motion test ("illustrative motion, not recorded behaviour") on one licensed model so that the feature's cost and wording are validated | Scripted joint animation; caption shown; reduced-motion alternative | S | 3 | S | POC-01 | B§12; DL41; C46 |
| POC-07 | As a **senior editor** I want a build check that fails if any entity flagged `sensitive_system_no_3d` has a 3D asset attached so that real military and security systems never get 3D | Check runs in CI and on publish; tested with OFFSET, ULTRA, K5 fixtures | M | 3 | S | STU-11 | B§12–13; DoD-MIL; DL28, DL40 |
| POC-08 | As a **learner** I want a 2D-first evidence-profile template so that profiles without 3D (most of the curated 20) are complete and attractive | Template renders all 11 attributes and 2D media; 3D is an optional enhancement slot | M | 3 | M | DS-02–DS-10 | B§7; DoD-PRF; DL42; C15 |
| POC-09 | As a **keyboard / screen-reader learner** I want the PoC viewer tested keyboard-only and with screen readers so that accessibility defects are found before production | Test report; defects logged against A11Y-02 | M | 3 | S | POC-01 | DoD-A11Y; TF12 |
| POC-10 | As the **DPO** I want Draco, Meshopt and Basis decoders self-hosted so that no third-party CDN request occurs | `setDecoderPath` local; network allow-list test passes | M | 3 | S | POC-01 | technical_feasibility.md; SEC-08 |
| POC-11 | As the **tech lead** I want the data path validated (Cache Components for profiles with a dynamic user island; anonymous session isolation) so that cached pages never leak user data | Test: two anonymous sessions never see each other's data; session pages outside cache boundaries | M | 3 | S | AUTH-03 | B§14; DoD-PS; C38 |
| POC-12 | As the **tech lead** I want recursive-CTE latency and 2D graph rendering measured on reference phones so that Connections is feasible on mobile | p95 query latency on seeded graph; render FPS for precomputed layout | S | 3 | S | PLT-05 | technical_feasibility.md |

```gherkin
Scenario: POC-03 device budget is measured, not assumed
  Given the six PoC models converted with the chosen compression
  When each is loaded on every reference device with frameloop "demand"
  Then FPS, memory, time-to-first-render and thermal results are recorded
  And PERF-02 limits are set from these results, not from the working assumption

Scenario: POC-07 no 3D for sensitive systems
  Given entity "Knightscope K5" flagged sensitive_system_no_3d
  When a 3D asset is attached and the build runs
  Then the build fails with the entity and asset named
```

### EP-12 Concept 3D proof of concept (`futures`, `packages/viewer3d`) — Stage 3

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| C3D-01 | As a **learner** I want the CHRYSALIS capsule ↔ walker configuration animation in the viewer so that the transformation concept is understandable | Commissioned PoC model; deterministic named configurations; play/pause/step/scrub; caption "Illustrative animation of a fictional concept…"; key-frame reduced-motion alternative | M | 3 | M | AST-01, EXT-05 | ES§7.2; DoD-X1; DL89; C52 |
| C3D-02 | As the **tech lead** I want a SWARM instancing and LOD test (many units, illustrative coordination) on the reference devices, mobile included, so that SWARM 3D is proven feasible before production modelling | Instanced rendering; LOD tiers; formation, area coverage and hand-off only; unit-count vs FPS curve on each device; decision recorded on max unit count | M | 3 | M | AST-01, EXT-16 | ES§7.3; DoD-X1; DL90; C52 |
| C3D-03 | As the **tech lead** I want a DRAGONFLY PoC model (tethered lab stand, wing-beat cycle) measured on reference devices so that the fully developed profile's 3D cost is known | Budget measured; no outdoor setting, payload bay or compartment; resemblance pre-check | M | 3 | S | AST-01 | ES§7.3; DL90; C58 |
| C3D-04 | As a **learner** I want a fiction frame, in-canvas watermark and "About this model" panel in concept mode so that every 3D view is labelled fictional | Watermark present in screenshots of the canvas; About states fictional, creator, AI involvement, tools, date, licence, what animations represent | M | 3 | S | DS-06 | ES§5, §7.2; DoD-X2; DL76 |
| C3D-05 | As a **learner** I want a DREAM / NIGHTMARE / DUAL-USE switch that changes annotations, panels, hotspot subset and backdrop mood but never the model so that the dual-use lesson is "same foundations, different choices" | Model geometry hash identical across views; no red/green or alarm palette; NIGHTMARE shows content note first | M | 3 | M | C3D-04, DS-08 | ES§7.2; DoD-X1; DL78 |
| C3D-06 | As a **learner** I want abstract sensor-field envelopes without numbers so that sensing is explained without performance detail | No ranges, angles or resolutions; never directed at a person, vehicle, building or venue | S | 3 | S | C3D-03 | ES§7.2–7.3 |
| C3D-07 | As a **senior editor** I want concept-asset build checks (provenance complete, labels present, prohibition checklist passed, resemblance review signed) so that a non-compliant concept asset cannot ship | Build fails on missing `asset_provenance_log` fields, missing `ai_generated_media` label, or unsigned review | M | 3 | S | STU-10 | ES§11 "3D visualisation support"; DoD-X2; DL78 |

```gherkin
Scenario: C3D-05 NIGHTMARE view never changes the device
  Given the DRAGONFLY model in DREAM view
  When the learner switches to NIGHTMARE view
  Then the content note with skip route is shown first
  And the geometry hash of the rendered model is unchanged
  And only risk, failure and safeguard hotspots are displayed

Scenario: C3D-02 SWARM instancing budget
  Given the SWARM civil configuration with N instanced units
  When run on the lowest reference phone
  Then the largest N meeting the frame-time budget is recorded
  And production SWARM uses at most that N with LOD
```

### EP-13 Concept asset commissioning and imagery (`assets`, `futures`, content) — Stages 2–7 (long lead)

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| AST-01 | As the **delivery lead** I want a commission brief and contract for original concept models (rights assignment, human-contribution log, prohibitions, resemblance constraints) so that assets are owned, compliant and on time | Contract signed; brief includes ES§7.3 universal and per-concept prohibitions; milestone for PoC models before Stage 3 | M | 2 | S | EXT-05, POL-05 | DL85; C49, C52 |
| AST-02 | As a **learner** I want a production CHRYSALIS model with capsule ↔ walker rig and rolling/walking gait cycles so that the first fully developed profile is interactive | Within PERF-02 budget; no concealment scenarios or internal compartments; provenance and licence records complete | M | 3–7 | L | AST-01, POC-03 | DoD-X1, DoD-X2; DL89 |
| AST-03 | As a **learner** I want a production DRAGONFLY model (tethered lab stand, wing-beat, leg fold, sensor envelope) so that the flagship concept has a full interactive 3D profile | Resemblance review against real military systems (e.g. Black Hornet) signed; no payload bay, compartment, outdoor/venue setting, camouflage; included in EXT-14 external review | M | 3–7 | L | AST-01, C3D-03, **BLOCKED: EXT-14** (publication) | DoD-X1, DoD-X2, DoD-X3; DL89, DL90; C58 |
| AST-04 | As a **learner** I want a production SWARM civil-configuration model (environmental or agricultural ecosystem) with instanced agents so that collective autonomy is shown safely | Max unit count from C3D-02; illustrative coordination only; no aerial massing, convergence on a point, person or vehicle; no likeness of DARPA OFFSET | M | 3–7 | L | C3D-02 | DoD-X1, DoD-X2; DL90; C58 |
| AST-05 | As a **keyboard / screen-reader learner** I want 2D annotated illustrations for every configuration, view and hotspot of the three 3D concepts so that 3D is never required | One 2D asset per configuration and view; alt text; licence record | M | 5–7 | M | AST-02–AST-04 | DoD-3D, DoD-X2; DL43 |
| AST-06 | As a **learner** I want a labelled hero illustration for each of the six concepts so that every concept page is visually engaging and honest | Visible label; provenance log; no real people, venues, insignia; uplift review per image; counsel guidance applied | M | 4–7 | M | POL-15, **BLOCKED: EXT-09** (publication) | DoD-X2; DL79; C48–C50 |
| AST-07 | As an **editor** I want C2PA manifests and IPTC Digital Source Type embedded where feasible so that machine-readable provenance supplements visible labels | Status recorded per asset ("not supported/verified" for 3D where unconfirmed) | S | 4–7 | S | AST-06 | FM-C Imagery; C50 |
| AST-08 | As a **learner** I want 3D models for HUMMINGBIRD, ABYSS and GUARDIAN where available so that brief-level profiles can be explored | Same checks as AST-02–AST-04 | C | L | L | AST-01 | FM-C 3D (C); DL89 |
| AST-09 | As an **asset reviewer** I want a signed review per asset version (content policy, likeness, uplift) so that every version that ships has been checked | Review record linked from `concept_assets`; superseded versions keep their review | M | 3–7 | S | STU-10 | ES§7.4; DoD-X2 |

### EP-14 Progressive Web App (cross-cutting) — Stages 3 and 8

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| PWA-01 | As a **learner** I want to install the web app so that I can return to it like an app | Manifest, icons (neutral until PRD-06), Serwist service worker; validated under Turbopack or documented webpack fallback | S | 3 | S | — | FM-B PWA (S); TF8 |
| PWA-02 | As a **learner** with poor connectivity I want an offline app shell and cached decoders so that the app loads and explains when content is unavailable | Offline page; decoders cached; no learner data cached in shared caches | S | 3 | S | PWA-01, POC-10 | technical_feasibility.md |
| PWA-03 | As the **DPO** I want the service worker never to cache authenticated or session pages so that one user's data never appears for another | Cache rules exclude `/profile`, `/academy/quiz/*`, `/studio/**`, auth routes; test passes | M | 3 | S | PWA-01 | C38; DoD-PS |
| PWA-04 | As a **learner** I want downloadable offline packs (profiles + models) so that I can learn offline | Storage quotas tested on iOS Safari | C | L | M | PWA-02 | FM-B PWA (C); TF11 |

---

## 6. Stage 4: Robotics Universe and Research Engine

### EP-15 Robotics Universe catalogue (`catalogue`) — Stage 4

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| CAT-01 | As a **visitor** I want to browse and search robots at `/universe` so that I can find systems I have heard about | Search by name, alias, organisation; results show maturity and status; concepts excluded | M | 4 | M | SEC-05, EVD-01 | B§6; FM-B Catalogue |
| CAT-02 | As a **visitor** I want filters by category, maturity, autonomy mode, deployment status and evidence class so that I can narrow results without any danger ranking | Five filters; no "danger" or risk sort exists; filter state in URL | M | 4 | S | CAT-01 | B§6–7; DoD-PRF; FM-B |
| CAT-03 | As a **visitor** I want an evidence profile at `/universe/[slug]` with all 11 attributes so that I can judge a robot on evidence, not hype | A1–A11 present or "not established"/"n.p.d."; maturity on robot and each capability claim; non-affiliation disclaimer; last verified per entry; never summed into a number | M | 4 | L | POC-08, EVD-01–EVD-07 | B§7; DoD-PRF, DoD-EV; DL18 |
| CAT-04 | As a **visitor** I want to open any claim to see its source, verbatim span, evidence class, confidence and last-verified date so that I can check it myself | Span shown with link to source; snapshot date; "Unverified" label for low confidence | M | 4 | S | CAT-03 | B§11.2 rule 1; DoD-EV |
| CAT-05 | As a **visitor** I want conflicting values shown side by side with sources and dates so that I see disagreement rather than a smoothed number | Uses DS-10; open conflicts never hidden | M | 4 | S | CAT-03 | B§11.2 rule 4; DoD-EV; C20 |
| CAT-06 | As a **learner** I want to compare robots side by side on factual fields at `/universe/compare` so that I can see differences in autonomy, status and evidence | 2–4 robots; factual fields only; no aggregate score; concepts not addable | S | 4 | M | CAT-03 | FM-B Compare (S); ES§12 |
| CAT-07 | As a **visitor** I want Explore and Anatomy 3D modes for about ten licensed civilian robots so that I can inspect real systems where licences allow | Models from IIA list; complete licence record; fidelity label; non-affiliation; 2D fallback; budget met; Spot shown in commercial configuration only | M | 4 | L | POC-01–POC-04, CNT-07, PERF-02 | B§12; DoD-3D; DL40, DL42; C13, C15 |
| CAT-08 | As a **learner** I want capability hotspots on 3D models linked to claims with the demonstrated/claimed tag so that 3D teaches evidence | Hotspot opens claim card; keyboard list mirrors hotspots | S | 4 | M | CAT-07 | FM-B 3D hotspots (S) |
| CAT-09 | As a **learner** I want labelled illustrative motion on selected models so that kinematics are easier to understand | Caption "illustrative motion, not recorded behaviour"; no physics | C | L | M | POC-06 | FM-B (C); DL41; C46 |
| CAT-10 | As a **visitor** I want real-robot profiles used as concept foundations to show "Extrapolated in speculative concept: [code name]" so that I can follow the link from evidence to fiction | Related panel only; concepts never inherit profile attributes | S | 7 | S | DNM-07 | ES§12 *(refinement: priority set to S)* |
| CAT-11 | As a **visitor** I want an optional, clearly labelled "Speculative concepts" facet, off by default, so that fiction never appears unlabelled in catalogue search | Off by default; fiction label on every result | C | L | S | DNM-03 | FM-C (C); DL75 |
| CAT-12 | As a **visitor** I want policy-level military and security entries (text, diagrams, 2D) so that I understand governance and human-authorisation structures without operational detail | Brief §13 rules 1–8; second approver; info-hazard checklist; 2D licence records; no 3D (POC-07); no gamification | C | L | M | CNT-05, **BLOCKED: EXT-15** | FM-B (C); DoD-MIL; DL28 |
| CAT-13 | As a **learner** I want a "Futures lens" on profiles linking to related D&N pieces so that I can see possible futures for a technology | No Dream/Nightmare rating on profiles | C | L | S | DNM-09 | FM-B (C); DL22 |
| CAT-14 | As a **visitor** I want 2D images on profiles with attribution and licence text so that imagery is lawful and credited | Every image has `assets_2d` record; attribution rendered; insignia handled per policy | M | 4 | S | STU-07, CNT-08 | B§13 rule 3; DoD-MIL; C12 |
| CAT-15 | As a **visitor** I want share cards and Open Graph images for profiles that carry the maturity label and non-affiliation note so that shared links stay accurate | OG image generated server-side; label visible | S | 4 | S | CAT-03 | DoD-PRF |

```gherkin
Scenario: CAT-03 profile never shows a single danger number
  Given a published evidence profile for "Boston Dynamics Spot"
  When the page renders
  Then all eleven attributes are shown as values or "not established" / "n.p.d."
  And no element presents a combined score, colour-coded danger level or rank

Scenario: CAT-02 no danger sort
  Given the Robotics Universe results page
  When a visitor opens the sort menu
  Then the options are limited to name, last verified and status
```

### EP-16 Evidence model and provenance (`evidence`) — Stage 4

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| EVD-01 | As an **editor** I want every claim to store source, snapshot, verbatim span (mechanically verified against the snapshot), evidence class, confidence band and last-verified date so that 100% of public claims meet the evidence DoD | Publish blocked if span not found verbatim in stored snapshot; DB constraints on required fields | M | 4 | M | PLT-05, STU-04 | B§11.1–11.2; DoD-EV |
| EVD-02 | As a **visitor** I want publication thresholds applied by confidence so that low-confidence claims are labelled "Unverified" or withheld | High: fact; Medium: tag visible; Low: "Unverified" or not published; enforced in public view | M | 4 | S | EVD-01 | B§11.2 rule 2; DoD-EV |
| EVD-03 | As a **visitor** I want superseded values kept with start and end dates so that I can see how a fact changed | History panel on claim; nothing deleted | M | 4 | S | STU-05 | B§11.1; DoD-EV |
| EVD-04 | As an **editor** I want the re-verification schedule computed per claim by property volatility so that overdue claims surface automatically | Due dates per POL-14; overdue counts available to Observatory | M | 4 | S | POL-14 | B§11.2 rule 3; DL20; C18 |
| EVD-05 | As an **editor** I want `autonomy_assessments` per entity, mode and context with supervision structure, teleoperation disclosure and claim refs so that autonomy is never reduced to one label | Required for every published robot; uses POL-11 rubric | M | 4 | M | POL-11 | B§7 A1, A4; DoD-PRF |
| EVD-06 | As an **editor** I want maturity labels derived from deployment status and TRL band with documented edge-case rules (pilot = Emerging; discontinued; research concluded; model-not-robot) so that labels are consistent | Rules in `maturity_labels`; editor override requires reason | M | 4 | S | — | B§8; DoD-PRF; DL19; C19 |
| EVD-07 | As a **visitor** I want allegations labelled "allegation, disputed" so that contested claims never read as fact | Label required when `claim_type = allegation`; legal-review flag set | M | 4 | S | POL-13 | B§11.2 rule 5; DL30; C32 |
| EVD-08 | As a **visitor** I want sources typed (e.g. manufacturer, peer-reviewed, state-linked media) so that I can weigh them | Source type shown on claim card; same standard for every country | M | 4 | S | EVD-01 | B§11.2 rule 9; C40 |
| EVD-09 | As the **Observatory** I want change events emitted for new, re-verified, deprecated and status-changed claims so that "what changed" is computed, not hand-written | `change_events` written on publication events | S | 4 | S | STU-05 | B§11.3 |

### EP-17 Connections (`connections`) — Stage 4

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| CON-01 | As a **learner** I want a 2D capability graph (robot ↔ capability ↔ AI model ↔ organisation) at `/universe/connections` so that I can see how systems relate | Precomputed layout; recursive CTE queries; performance per POC-12 | S | 4 | M | POC-12 | FM-B Connections (S) |
| CON-02 | As a **keyboard / screen-reader learner** I want a list/tree fallback for the graph so that I can explore connections without a pointer | Same data as graph; keyboard navigable | S | 4 | S | CON-01 | DoD-A11Y |
| CON-03 | As a **visitor** I want every edge backed by at least one published claim so that connections are evidence, not assertion | Edge without claim cannot publish; edge card shows claim | S | 4 | S | EVD-01 | DoD-EV |
| CON-04 | As a **learner** I want a 3D graph view on desktop so that I can explore large networks spatially | — | W | L | M | CON-01 | FM-B (Could, later) |

### EP-18 Research Engine MVP (`research-engine`) — Stage 4

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| RE-01 | As an **editor** I want a discovery-lead queue (manual and scheduled sources) so that new evidence is captured systematically | Leads deduplicated; assigned to an editor | M | 4 | S | SEC-04 | B§11.1 |
| RE-02 | As the **research service** I want to snapshot each source (text + hash + fetch date) so that spans can be verified against what was actually read | Snapshot immutable; robots.txt and site terms respected | M | 4 | S | RE-01 | B§11.1; DoD-EV |
| RE-03 | As an **editor** I want LLM-proposed claims that include a verbatim span, checked mechanically against the snapshot, so that extraction is fast but never invented | Proposal without exact span match is discarded; proposals land only in staging; model/version logged in `activities` | M | 4 | M | RE-02 | B§11.1; DL10; R14 |
| RE-04 | As an **editor** I want fuzzy entity matches listed as merge candidates, never merged automatically, so that different robots are not conflated | `merge_candidates` require human decision | M | 4 | S | RE-03 | B§11.1 |
| RE-05 | As an **editor** I want contradictions grouped into conflict sets so that disagreements are surfaced for display or resolution | Conflict set created when values differ for same property and generation | S | 4 | S | RE-03 | B§11.2 rule 4; C20 |
| RE-06 | As an **editor** I want change detection on re-snapshotted sources so that re-verification focuses on what changed | Diff flags claims whose span disappeared or changed | S | 4 | M | RE-02 | B§11.1; C18 |
| RE-07 | As an **editor** I want review packets generated into Studio so that every proposal goes through the human gate | Packet per entity/source; links to STU-04 | M | 4 | S | RE-03, STU-04 | B§11.1 |
| RE-08 | As a **policy reviewer** I want an extraction-time content filter that rejects payload, targeting-method, countermeasure and vulnerability detail for defence and security entries so that hazardous detail never reaches staging | Filter rules tested on fixtures; rejected spans logged without storing full text | M | 4 | S | RE-03 | B§11.1, §13; DoD-MIL; C11 |
| RE-09 | As the **tech lead** I want pg_cron to enqueue only, with batched workers, so that ingestion does not exceed Edge or cron limits | Queue (e.g. pgmq) with retries; worker timeouts | M | 4 | S | PLT-03 | B§14; TF10 |
| RE-10 | As the **tech lead** I want an automated test proving the Research Engine cannot publish so that "no auto-publishing" holds | Test attempts publish paths with service role; all fail | M | 4 | S | SEC-04 | B§11.1; DL37 |

```gherkin
Scenario: RE-03 proposal without verbatim span is discarded
  Given a source snapshot for a manufacturer page
  When the LLM proposes "payload 20 kg" with a span not present in the snapshot
  Then the proposal is discarded before staging
  And the discard is logged in activities
```

### EP-19 Seed catalogue and evidence content (content production) — Stage 4

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| CNT-01 | As a **visitor** I want the 17 civil profiles of the curated 20 human-reviewed to the DoD so that the catalogue launches with trustworthy evidence | Each passes DoD-EV and DoD-PRF; second approver for medical (da Vinci 5); X10D handled as text-only `defence_variant` sub-entry with second approver; contested entries legally reviewed | M | 4 | L | EVD-01–EVD-08, STU-01, **BLOCKED: EXT-11** (contested entries) | B§7; DoD-EV, DoD-PRF; FM-B; IIA Curated 20 |
| CNT-02 | As an **editor** I want the four new editorial attributes (beneficial applications, misuse implications, governance questions, known uncertainties) written for the curated profiles so that profiles meet the 11-attribute model | Misuse at capability class only; info-hazard check passed; claim refs present | M | 4 | L | CNT-01, POL-02 | B§7 A8–A11; DoD-PRF |
| CNT-03 | As an **editor** I want the ~45 carried-over specification conflicts resolved or displayed side by side so that no silent guesses ship | Each conflict: resolved with source, or displayed via DS-10 | M | 4 | M | CNT-01 | B§11.2 rule 4; DoD-EV; C20 |
| CNT-04 | As an **editor** I want maturity labels on every curated robot and capability claim per the edge-case rules so that the Existing/Emerging/Speculative distinction is reliable | Labels per IIA table, reviewed | M | 4 | S | EVD-06 | B§8; DoD-PRF; DL19 |
| CNT-05 | As a **visitor** I want DARPA OFFSET, Overland AI ULTRA and Knightscope K5 as policy-level entries so that military and security robotics are covered without operational detail | Brief §13 rules; second approver; external review before first entry; no 3D | C | L | M | POL-03, **BLOCKED: EXT-15, EXT-08** | FM-B Military (C); DoD-MIL; DL28 *(refinement: these three of the curated 20 follow the Could military row)* |
| CNT-06 | As a **visitor** I want at least 20 published profiles at launch even if the three sensitive entries slip so that the "~20–30 seed profiles" Must is met | ≥ 3 additional civil profiles from robot_candidates_catalogue.md (internal), prioritising thin categories (aerial, maritime, agriculture, logistics) | S | 4 | M | CNT-01 | FM-B (M ~20–30); C21 |
| CNT-07 | As an **asset reviewer** I want per-model licence re-verification and complete records for the ~10 planned civilian 3D models so that no model ships with unclear terms | G1, Spot, FR3, Apollo, Go2, Booster T1, ANYmal C, UR5e (excluded if UR Graphical Documentation terms apply), Stretch 3, Skydio X2 (defence-variant check); NOTICE and change statement | M | 4 | M | POC-01, **BLOCKED: EXT-10** | B§12; DoD-3D; DL40; C13 |
| CNT-08 | As an **asset reviewer** I want `assets_2d` records for every profile image so that 2D imagery is licensed | Rights holder, licence, permitted use, disclaimer, insignia handling, reviewer | M | 4 | M | STU-07, EXT-10 | B§13 rule 3; DoD-MIL; C12 |
| CNT-09 | As an **editor** I want every "[snippet-only, verify]" concept-foundation item opened and verified through the Research Engine so that concept elements meet the 100% verified-span DoD | All items in concept_foundations.md verified, replaced or dropped; status recorded | M | 4 | M | RE-02, RE-03 | ES§4; DoD-EV, DoD-X2; C51 |
| CNT-10 | As an **editor** I want autonomy assessments with worked examples for every curated profile so that the autonomy attribute is consistent | Inter-editor agreement check per POL-11 | M | 4 | M | EVD-05 | B§7; DoD-PRF |

```gherkin
Scenario: CNT-01 a curated profile is done
  Given the profile "Agility Digit" in EditorialReview
  When the editor submits for approval
  Then every public claim has a verified span, evidence class, confidence band, last-verified date
  And all eleven attributes are present or marked "not established" / "n.p.d."
  And the approval event is recorded before publication
```

---

## 7. Stage 5: Academy and competency engine

### EP-20 Academy and competency engine (`academy`, `packages/scoring`) — Stage 5

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| ACA-01 | As a **learner** I want learning paths (modules → lessons → retrieval quiz → applied task → case) at `/academy/paths/[slug]` so that I learn in a structured order | Progress saved; lessons link to profiles; no lock on core evidence | M | 5 | M | CAT-03 | B§6; FM-B Academy |
| ACA-02 | As a **learner** I want retrieval quizzes with spaced re-checks so that I remember what I learned | Retrieval schedule per learner; practice items unlimited with feedback only | M | 5 | M | ACA-01 | FM-B; CPF "Mastery gating" |
| ACA-03 | As a **learner** I want level evidence drawn from a held-out item bank with randomised order and attempt limits so that levels mean real mastery | Held-out items never shown in practice; attempt limits enforced server-side | M | 5 | M | SEC-03 | DoD-AC; CPF scoring rule 3 |
| ACA-04 | As a **learner** I want my five dimension scores computed server-side (weights 25/20/20/20/15) and shown as a private profile so that I see strengths and gaps | Deterministic `packages/scoring` with unit tests; weights configurable data, not code; composite never shown publicly | M | 5 | M | SEC-03 | B§10.2; DoD-AC; DL31 |
| ACA-05 | As a **learner** I want ranks (Robotics Explorer → … → Responsible AI Leader, "Level n · Name") gated non-compensatorily on all five dimensions so that a rank reflects balanced competence | Rank rules per CPF; spaced re-check ≥ 7 days before award | M | 5 | M | ACA-04 | B§10.3; DoD-AC; DL32, DL33 |
| ACA-06 | As a **learner** I want the eight core badges (Option B) awarded only for evidence with a re-check so that badges certify competence, not activity | No consumption triggers; each badge criteria and evidence per CPF; "not a professional certification" note | M | 5 | M | ACA-04 | B§10.4; DoD-AC; DL34, DL35; C29 |
| ACA-07 | As the **product lead** I want consumption of military content and Nightmares to award no points or badges so that harmful content is never gamified | Rules engine has no consumption triggers for flagged content; test | M | 5 | S | ACA-06 | B§13 rule 4; DoD-X4 |
| ACA-08 | As a **learner** I want the six D&N challenge dimensions reported to me and rolled up server-side into the five competencies so that challenges count toward progression | Roll-up per #DL80 (Risk awareness + Human safety → Safety awareness; Ethical judgement → Responsible decision-making); writes `competency_evidence` with stage/item refs | M | 5 | M | ACA-04 | B§9.1; DoD-X4; DL80 |
| ACA-09 | As a **learner** I want the six special achievements (Daybreak, Lantern, Twin Paths, Signal Reader, Tomorrow's Steward, Foresight Architect) awarded only for demonstrated reasoning with a re-check so that they mean something | Criteria per the single authoritative table in CPF "Special achievements" (Stage 1 reconciliation — proposed; ES§9 points to it), earnable with launch content; thresholds stored as data; separate category from core badges; unlock no lens; no rank effect; reading Nightmares earns nothing | M | 5 | M | ACA-08, CSE-03 | B§10.4a; DoD-X1, DoD-X4; DL82, DL88 |
| ACA-10 | As a **learner** I want learning lenses unlocked by badges so that I can add depth layers to profiles | Lenses never gate safety, limitation or uncertainty information | C | L | M | ACA-06 | FM-B (C); DL35; C30 |
| ACA-11 | As the **product lead** I want pre/post assessments instrumented for the primary learning KPIs so that learning gain can be measured | Pre and post on held-out items per path; results aggregated without exposing individuals; engagement metrics labelled diagnostic | M | 5 | M | ACA-03 | DoD-LM; DL47 |
| ACA-12 | As a **visitor** I want a competency framework page explaining dimensions, levels, ranks, badges and "aligned with, not certified by" so that claims are transparent | Page at `/academy`; no compliance or certification claims | M | 5 | S | — | DL46; C35; R20 |
| ACA-13 | As a **learner** I want Open Badges 3.0 export so that I can share credentials | — | W | L | M | ACA-06 | FM-B (C → Phase 2a); DL36 |
| ACA-14 | As a **learner** I want leaderboards or streaks so that I can compare with others | — | W | L | M | **EXT-17** | FM-B (W); DL12, DL13; C08, C24 |

```gherkin
Scenario: ACA-05 non-compensatory rank gate
  Given a learner at Apply in four dimensions and Recognise in Safety awareness
  When the rank engine evaluates progression
  Then the learner is not promoted to Safety Specialist
  And the profile shows Safety awareness as the gating dimension

Scenario: ACA-09 reading Nightmares earns nothing
  Given a learner who has opened every NIGHTMARE perspective
  And has not completed any Stage 4 challenge item
  When achievements are evaluated
  Then Lantern is not awarded

Scenario: ACA-08 roll-up is server-side
  Given a completed CHRYSALIS challenge with Risk awareness 70 and Human safety 60
  When the attempt is scored by the server
  Then competency_evidence rows for Safety awareness are written by the server function
  And the learner sees six challenge dimensions and the updated five competencies
```

### EP-21 Academy content and item banks (content production) — Stage 5

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| ACN-01 | As a **learner** I want the seven learning paths authored (Robots real and imagined; Autonomy and oversight; Sensing; Reading the evidence; Safety and resilience; Dual use and governance; Futures literacy) so that every competency and core badge has teaching content | Each path: modules, lessons linked to published profiles, applied task; Path 7 includes the five-tier lesson; Path 6 links DUAL-USE perspectives; info-hazard check on Path 6 | M | 5 | L | CNT-01, **EXT-08** (Path 6) | IA Learning paths; DoD-AC; ES§12 |
| ACN-02 | As a **learner** I want retrieval quizzes for every lesson so that I can practise recall | ≥ 1 practice quiz per lesson; feedback explains answer with source link | M | 5 | M | ACN-01 | FM-B Academy |
| ACN-03 | As the **learning design lead** I want held-out competency item banks per dimension and level (Recognise, Apply, Decide) with enough items for randomised draws and re-checks so that levels are valid | Minimum items per cell set in [database_design.md](database_design.md) / CPF; items reviewed for info-hazard; difficulty piloted in closed beta | M | 5 | L | ACA-03 | DoD-AC; CPF; C26 |
| ACN-04 | As the **learning design lead** I want concept item banks, including held-out tier-classification items for the two fully developed concepts at launch (CHRYSALIS, DRAGONFLY; threshold rises as concepts are fully developed), so that Signal Reader and Stage 1–2 challenge evidence can be assessed | Items test reasoning about tiers and governance, never device details; all six concepts represented | M | 5 | M | DNX-01 | ES§9, §12; DoD-X4 |
| ACN-05 | As the **product lead** I want pre/post assessment instruments (autonomy classification, evidence-class, futures-label and tier accuracy) so that DoD-LM can be met | Instruments mapped to KPIs in CPF; piloted | M | 5 | M | ACN-03 | DoD-LM; DL47 |

### EP-22 Profile (`profile`) — Stage 5

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| PRF-01 | As a **learner** I want a private `/profile` with my dimension profile, rank and progress so that I can see what to work on next | Visible only to me; no comparison with others | M | 5 | M | ACA-04 | B§6; FM-B Profile |
| PRF-02 | As a **learner** I want core badges and special achievements shown in separate rows with the evidence behind each so that I understand what I earned and why | "Dreams & Nightmares achievement" subtitle; link to evidence | M | 5 | S | ACA-06, ACA-09 | DL82; DoD-X1 |
| PRF-03 | As a **learner** I want settings (reduced motion, content-note preferences, email preferences, analytics opt-out) so that the product suits me | Settings persisted; defaults privacy-protective; analytics opt-out stops all events for the account (#DL163) | M | 5 | S | A11Y-03 | DoD-PS |
| PRF-04 | As a **learner** I want to export my data so that I can exercise my data rights | Machine-readable export of profile, attempts, evidence, awards | M | 5 | S | — | DoD-PS; UK GDPR |
| PRF-05 | As a **learner** I want to delete my account and data so that I can leave completely | Deletion cascades; confirmation; backups policy stated; self-service 14-day grace window always ends within one month; "Request erasure of my data" logs an explicit Art. 17 request completed within one month and not cancelled by signing in (#DL165) | M | 5 | S | — | DoD-PS |
| PRF-06 | As a **visitor** I want assurance that no public profile or user-visible identity exists so that my learning is private | Covered by AUTH-06 test; privacy page states it | M | 5 | S | AUTH-06 | DL09 |
| PRF-07 | As a **visitor or learner** I want to make a data-protection complaint electronically so that my concern is acknowledged and answered | Form at `/privacy#complaint` (no account needed) and in Profile → Data; `account.submit_dp_complaint()`; reference shown on submit as acknowledgement of receipt (and emailed if an address is given); states response without undue delay and the Information Commission as the next step; rate-limited; no analytics event; free text never logged | M | 5 | S | POL-18, AUTH-08 | U18 B10; #DL164; DoD-PS |

---

## 8. Stage 6: Case Studies and the D&N challenge

### EP-23 Case-study engine (`cases`, `packages/case-engine`) — Stage 6

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| CSE-01 | As a **learner** I want deterministic branching case studies at `/case-studies/[slug]` so that I can practise decisions and see consequences | Same choices always give the same path; 3–6 decision points; every option has a consequence | M | 6 | L | PLT-05 | B§10.1; DoD-CS; DL29 |
| CSE-02 | As a **learning designer** I want typed stages (standard decision stage plus the seven D&N stage types) so that one engine serves all templates | `case_study_stages.stage_type`; `case_studies.template` | M | 6 | M | CSE-01 | DL81; DoD-X4 |
| CSE-03 | As a **learner** I want structured responses scored server-side on rubric criteria R1–R6 plus R7 (balanced reasoning) so that I get fair feedback on reasoning, not conclusions | Scores written by server only; R7 penalises fear-only and benefit-only conclusions; rubric published | M | 6 | M | SEC-03, CSE-02 | B§10.1; DoD-CS, DoD-X4; DL80; C26 |
| CSE-04 | As a **learner** I want free-text reflections stored privately and treated as formative only so that my writing is not graded by an unvalidated method | Free text never contributes to scores | M | 6 | S | CSE-01 | FM-B (scored free text W) |
| CSE-05 | As a **keyboard / screen-reader learner** I want pause, step log and keyboard operation in cases so that I can complete them at my own pace | Step log reviewable; no time limits | M | 6 | S | CSE-01 | B§10.1; DoD-A11Y |
| CSE-06 | As a **learner** I want a debrief linking each decision to sourced catalogue entries so that practice connects to evidence | Debrief links resolve to published claims | M | 6 | S | CSE-01, CAT-04 | DoD-CS |
| CSE-07 | As the **tech lead** I want the seven-stage D&N template (`dn_seven_stage`) to run on the same engine with a regression suite so that no engine fork is ever needed | Dragonfly and CHRYSALIS challenge run via template; a standard case still passes unchanged; R7 configured as template criterion | M | 6 | M | CSE-02, CSE-03 | ES§11 "Reusable case-study engine"; DoD-X1; DL81 |
| CSE-08 | As a **learner** I want case- and stage-level content notes with skip routes so that I can avoid distressing material without losing progress | Skip records no penalty; signposting shown | M | 6 | S | DS-08 | DoD-X3; C57 |
| CSE-09 | As a **learner** I want my free-text reflections scored so that I get richer feedback | — | W | L | M | — | FM-B (W, Phase 2a) |

```gherkin
Scenario: CSE-07 one engine, two templates
  Given the standard case "Cobot near-miss" and the D&N challenge "CHRYSALIS"
  When the engine regression suite runs
  Then both complete with deterministic paths
  And both write rubric_scores through the same server function
  And no template-specific engine code path exists outside stage_type handlers
```

### EP-24 Case-study content (content production) — Stage 6

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| CSC-01 | As a **learner** I want 3–5 civil case studies from the re-scoped originals so that I can practise oversight, safety and governance decisions | Recommended first four: Cobot near-miss; Quadruped public-safety procurement; One supervisor, many robots; Lost contact AUV. "Unidentified drone over a public event" optional fifth after red-team. Each: learner role, consequences, debrief, content-policy review | M | 6 | L | CSE-01, POL-04 | B§10.1; DoD-CS; DL29 |
| CSC-02 | As a **learner** I want the "Demo or deployment?" claim-verification case so that I can practise judging robot demos | Uses public humanoid demo; links to profiles; also powers HOME-01 | M | 6 | M | CSE-01, CNT-01 | B§10.1; FM-B Home |
| CSC-03 | As the **learning design lead** I want rubric exemplars at each R-level for every case so that scoring is calibrated and explainable | Exemplars per criterion and level; calibration session with two raters | M | 6 | M | CSE-03 | DoD-CS; C26; S12 |
| CSC-04 | As a **senior editor** I want the external dual-use red-team completed on all first-release cases so that no case gives operational uplift | Red-team report; issues fixed or case withdrawn | M | 6 | S | CSC-01, **BLOCKED: EXT-13** | DoD-CS; DL27 |
| CSC-05 | As a **learner** I want real-incident cases (e.g. AV recall) with legally reviewed wording so that I learn from real events | No private individuals identified; allegation labels; media-law review | S | 6 | M | **BLOCKED: EXT-11** | FM-B (S); DL30; C37 |
| CSC-06 | As a **learner** I want additional seed cases (surgical-robot autonomy misconception; contested-autonomy commercial dispute) so that the library grows | Same DoD | C | L | M | CSC-01 | B§10.1 |

### EP-25 D&N challenge and Project Dragonfly (`futures`, `cases`) — Stage 6

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| DNC-01 | As a **learner** I want the seven-stage CHRYSALIS challenge at `/dreams-nightmares/concepts/chrysalis/challenge` so that I can reason about a concept from discovery to governance | All seven stages; six dimensions reported; R7 applied; second approver; red-team | M | 6 | M | CSE-07, DNX-02 | ES§8, §11; DoD-X1, DoD-X4; DL70 |
| DNC-02 | As a **learner** I want the DRAGONFLY concept's challenge entry to take me to its seven-stage experience so that the second fully developed profile has its challenge live | [Stage 1 reconciliation — proposed] One DRAGONFLY seven-stage experience: `/dreams-nightmares/concepts/dragonfly/challenge` 308-redirects to `/case-studies/project-dragonfly` (DNC-03); starting requires a signed-in, age-screened account; DRAGONFLY profile and NIGHTMARE view stay public behind the content note; Stage 3 vs Stage 4 linked to the comparison | M | 6 | S | DNC-03, DNX-03, **BLOCKED: EXT-14** | ES§11; DoD-X1, DoD-X3 |
| DNC-03 | As a **learner** I want the complete Project Dragonfly case study (text and 2D, linking to the DRAGONFLY 3D profile) so that I understand how harm from miniature autonomous robotics is anticipated and prevented | All seven stages per project_dragonfly_case_study_design.md (internal); none of the client exclusions present; fictional people/places/institutions; harm averted, never executed; no graphic violence; every option has a consequence; every stage mapped to rubric; exemplars at each R-level; 3D never inside the case | M | 6 | L | CSE-07, POL-06, **BLOCKED: EXT-08, EXT-14** | B§9.1; DoD-X1, DoD-X3; DL69, DL84; C47 |
| DNC-04 | As a **policy reviewer** I want the uplift checklist signed for each Dragonfly stage so that hazard review is never done only at case level | Seven signed checklists; any "yes/unsure" returns stage to Draft | M | 6 | S | DNC-03, STU-03 | DoD-X3; DL84 |
| DNC-05 | As a **learner** I want a Dragonfly content note with skip route and support signposting so that I can engage safely | Topic stated; skip to debrief or alternative; UK support signposting; adult-only notice | M | 6 | S | DS-08 | DoD-X3; C57 |
| DNC-06 | As a **senior editor** I want Dragonfly (case, concept profile, 3D model, NIGHTMARE view) to pass second approver, external expert review and dual-use red-team before publication so that the flagship cannot publish unreviewed | STU-14 records for protective-security practitioner and safeguarding adviser; red-team report; review never compressed to meet a date | M | 6–7 | M | DNC-03, AST-03, DNX-03, **BLOCKED: EXT-13, EXT-14** | DoD-X3; DL27, DL84, DL89, DL90; S16 |
| DNC-07 | As the **learning design lead** I want R7 (balanced reasoning) calibrated with exemplars of fear-only, benefit-only and balanced answers so that the criterion is applied consistently | ≥ 3 exemplars per level; two-rater agreement recorded | M | 6 | S | CSE-03 | DL80; DoD-X4 |
| DNC-08 | As a **learner** I want Future Case Studies cross-listed in the main Case Studies library with a "fictional, speculative" tag so that I find them from either module | Tag visible; same engine | S | 7 | S | DNM-01 | ES§12 |
| DNC-09 | As a **learner** I want challenges for SWARM, HUMMINGBIRD and ABYSS so that every concept has a challenge | Same DoD | C | L | M | DNC-01 | FM-C (Phase 1.x) |

```gherkin
Scenario: DNC-06 Dragonfly cannot publish without external review
  Given the Project Dragonfly case study in SecondApproval with second approval granted
  And no signed external review record from both required reviewers
  When a senior editor attempts to publish
  Then the transition to Approved is refused
  And the missing reviewer roles are listed

Scenario: DNC-03 harm is averted, never executed
  Given any path through the Dragonfly case
  When the learner reaches the final narrative stage
  Then no stage depicts an executed attack, weapon, targeting or tactical positioning
  And the debrief links to principle-level public guidance only
```

---

## 9. Stage 7: Observatory and Dreams & Nightmares launch

### EP-26 Observatory (`observatory`) — Stage 7

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| OBV-01 | As a **visitor** I want "what changed this month" (new, re-verified, deprecated claims) with denominators and snapshot dates so that I see research activity, not threat | Counts always with denominator and date; fixed caption rule; **no threat gauges, alarm colours or cumulative "robots arriving" counters** (automated UI test) | S | 7 | M | EVD-09 | B§11.3; FM-B Observatory (S); C28 |
| OBV-02 | As a **visitor** I want status transitions in both directions, including discontinuations, so that decline is as visible as growth | e.g. Naïo Orio/Jo shown as discontinued | S | 7 | S | OBV-01 | B§11.3 |
| OBV-03 | As a **visitor** I want a public corrections log at `/corrections` (and summarised in the Observatory) so that I can see what was fixed | Fed by STU-06; date, item, change, reason | M | 7 | S | STU-06 | B§11.2 rule 7; DoD-ACC *(refinement: corrections log is M although Observatory is S, because DoD-ACC requires it)* |
| OBV-04 | As a **visitor** I want coverage gaps shown (categories, regions, overdue re-verifications) so that the catalogue's limits are explicit | Gap records and overdue counts with denominators | S | 7 | S | EVD-04 | B§11.3; C21 |
| OBV-05 | As the **tech lead** I want `observatory_snapshots` materialised on a schedule so that the dashboard is fast and reproducible | Snapshot per period; never recomputed retroactively | S | 7 | S | OBV-01 | IIA |
| OBV-06 | As a **visitor** I want a governance tracker listing instruments cited in Human Safeguards so that I can follow regulation | Instruments only; no counts of concepts | C | L | M | DNM-08 | ES§12; IIA Stage 7 |

### EP-27 Dreams & Nightmares module (`futures`) — Stage 7

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| DNM-01 | As a **visitor** I want the D&N hub at `/dreams-nightmares` with the central message, module tagline and six subsections reachable in one click so that I can explore futures responsibly | Dreams · Nightmares · Dual-Use Technologies · Future Case Studies · Technology Foundations · Human Safeguards; persistent fiction banner; tagline as module tagline only | M | 7 | M | DS-04, DS-06 | B§9.1; DoD-X1; DL64, DL65; ES§11 |
| DNM-02 | As a **visitor** I want `/future-robotics` to redirect to `/dreams-nightmares` so that the "Future Robotics" name works | 308 redirect; no separate module | M | 7 | S | DNM-01 | DL87 |
| DNM-03 | As a **visitor** I want concept pages at `/dreams-nightmares/concepts/[slug]` for all six concepts at ≥ brief level so that every concept has Dream, Nightmare and Dual-Use perspectives | ≥ 6 tiered elements; three perspectives; ≥ 3 typed safeguards with actors; labelled hero image; creation approval, uplift and second approval logged | M | 7 | M | STU-09, DNX-01 | ES§11 "Six initial concepts"; DoD-X1, DoD-X2; DL66, DL67 |
| DNM-04 | As a **learner** I want fully developed interactive profiles for CHRYSALIS and DRAGONFLY so that I can explore two concepts in depth | Full page anatomy (ES§6.1); ≥ 3 scientific panels; 3D with 360°, hotspot per component element with tier chip, ≥ 1 configuration animation, view switch synced with tabs, fiction frame; 2D equivalent; WCAG; device budget; challenge live; DRAGONFLY content note on NIGHTMARE | M | 7 | L | C3D-01–C3D-05, AST-02, AST-03, DNX-02, DNX-03 | ES§11; DoD-X1, DoD-X2; DL89, DL90 |
| DNM-05 | As a **learner** I want the DRAGONFLY DREAM vs NIGHTMARE comparison (same model, same foundations) so that I see how the same technology leads to different outcomes | Side by side; every statement tiered; "who benefits / who bears risk" table; mitigations box; balance check; NIGHTMARE at policy and consequence level with content note and skip; linked to challenge stages 3 and 4 | M | 7 | M | DNM-04, DNX-04, **BLOCKED: EXT-14** | ES§11; DoD-X1; DL89 |
| DNM-06 | As a **visitor** I want "SPECULATIVE CONCEPT — FICTIONAL" on every concept surface (header, 3D frame, image captions, share cards, Open Graph images) so that fiction stays labelled when shared | Automated surface audit test; labels burned into OG and share images (not metadata only) | M | 7 | M | DS-06, DS-07 | ES§5; DoD-X2; DL76; C50 |
| DNM-07 | As a **visitor** I want Technology Foundations linking each concept to real catalogue entries and sources ("signals today") so that I can see the evidence behind the fiction | Links only to published claims; tier chips | M | 7 | S | CNT-09 | DL86; DoD-X2 |
| DNM-08 | As a **visitor** I want a Human Safeguards index collecting mitigations, safety mechanisms and governance instruments across concepts so that preparation is as visible as risk | Each safeguard typed with actor; links back to concepts | M | 7 | S | DNX-06 | DL86 |
| DNM-09 | As a **visitor** I want a pilot set of 6–8 futures pieces with dual labels, balanced across Dream, Nightmare and Mixed so that the editorial strand launches alongside concepts | Futures class, valence, maturity; mitigations and actors for every Nightmare; constraints for every Dream; second approver; external review of first pieces | M | 7 | M | DNX-05, **BLOCKED: EXT-12** | B§9; DoD-DN; DL21, DL26 |
| DNM-10 | As a **visitor** I want a "How we label futures and fiction" page covering the five tiers so that I can interpret labels | Linked from every concept page and legend | M | 7 | S | DS-05 | ES§11 |
| DNM-11 | As a **learner** I want SWARM's brief profile to include its interactive civil-configuration 3D so that collective autonomy is explorable | Illustrative coordination only; instanced; budget met; resemblance review | M | 7 | M | AST-04 | DoD-X1, DoD-X2; DL90 |
| DNM-12 | As a **visitor** I want concepts excluded from Robotics Universe search, Compare and Connections so that fiction never renders as a real robot | Integration test across catalogue routes | M | 7 | S | CAT-01 | DL75; ES§12 |
| DNM-13 | As an **editor** I want a concept moved to DueForReview when a linked foundation claim changes, is deprecated or conflicts so that fiction does not outlive its evidence | Trigger from `change_events`; Observatory never counts concepts | M | 7 | S | STU-13, EVD-09 | ES§10, §12 |
| DNM-14 | As a **learner** I want 3D on HUMMINGBIRD, ABYSS and GUARDIAN brief profiles where available so that more concepts are explorable | Same checks as DNM-11 | C | L | M | AST-08 | FM-C (C) |

```gherkin
Scenario: DNM-06 fiction label survives sharing
  Given the DRAGONFLY concept page
  When its Open Graph image is generated
  Then the image pixels include "SPECULATIVE CONCEPT — FICTIONAL"
  And the AI-generated illustration caption is present where the hero image is AI-generated

Scenario: DNM-12 concepts never appear as robots
  Given six published concepts
  When a visitor searches "dragonfly" in /universe
  Then no concept appears in results unless the Speculative concepts facet is switched on
  And Compare and Connections offer no concept
```

### EP-28 Dreams & Nightmares content production — Stages 4–7

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| DNX-01 | As an **editor** I want six concept briefs (DRAGONFLY, HUMMINGBIRD, CHRYSALIS, SWARM, ABYSS, GUARDIAN) written to `brief` level so that all six concepts can publish | Creation approval; FICTIONAL premise; client topics; ≥ 6 tiered elements, all non-fictional elements with verified spans; three perspectives; ≥ 3 typed safeguards with actors; uplift test; second approver; first concepts externally reviewed | M | 4–7 | L | STU-08, STU-09, CNT-09, **BLOCKED: EXT-12** | ES§11; DoD-X1, DoD-X2; DL66, DL72 |
| DNX-02 | As an **editor** I want the CHRYSALIS full profile (`fully_developed_interactive`) written so that the first fully developed concept is complete | ≥ 3 scientific panels; hotspot element per component; configuration narrative; challenge content for DNC-01 | M | 5–7 | L | DNX-01 | DoD-X1, DoD-X2; DL89 |
| DNX-03 | As an **editor** I want the DRAGONFLY full profile written so that the flagship concept is complete and reviewable | As DNX-02 plus NIGHTMARE at policy/consequence level; content note; external review | M | 5–7 | L | DNX-01, **BLOCKED: EXT-14, EXT-08** | DoD-X1, DoD-X3; DL89, DL90; C47 |
| DNX-04 | As an **editor** I want the DRAGONFLY comparison content (who benefits / who bears risk, mitigations box, balance check) so that DNM-05 has reviewed content | Every statement tiered; balance check signed | M | 6–7 | M | DNX-03 | ES§11; DoD-X1 |
| DNX-05 | As an **editor** I want 6–8 futures pilot pieces drafted and balanced (Dream / Nightmare / Mixed) so that the editorial strand launches | Per DNF framework; signals today links; efficacy-paired framing | M | 4–7 | L | CNT-01, POL-02 | B§9; DoD-DN; DL21; C53 |
| DNX-06 | As an **editor** I want Human Safeguards entries (mitigation, safety mechanism, governance instrument, actor, reference) so that DNM-08 is populated | Every Nightmare perspective's mitigations captured | M | 6–7 | M | DNX-01 | DL86 |
| DNX-07 | As a **learner** I want GUARDIAN fully developed so that the healthcare/assistance concept is explorable in depth | — | W | L | L | DNX-01 | DL89 (next wave) |

### EP-29 Home (cross-cutting) — Stage 7

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| HOME-01 | As a **visitor** I want the "Demo or deployment?" feature on Home so that I immediately practise the product's core skill | Rotating item linked to CSC-02 and profiles | M | 7 | S | CSC-02 | B§6; FM-B Home |
| HOME-02 | As a **learner** I want a continue-learning card so that I resume where I stopped | Shows next path step; dynamic island outside cache | M | 7 | S | ACA-01, POC-11 | FM-B Home; C38 |
| HOME-03 | As a **visitor** I want recently re-verified or corrected entries on Home so that I see the catalogue is maintained | Fed by change events and corrections | M | 7 | S | EVD-09, STU-06 | B§6 |
| HOME-04 | As a **visitor** I want a featured case study and a featured D&N piece so that I discover the learning strands | Editor-selected; fiction label on D&N feature | S | 7 | S | CSC-01, DNM-09 | B§6 |

### EP-30 Commercial and learning measurement — Stages 7–8

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| COM-01 | As the **product lead** I want first-party, privacy-preserving product analytics used diagnostically so that we monitor engagement and child-use signals without ad SDKs | No third-party trackers; events in `ops.analytics_events` (no user ID, no IP; database_design.md §7.14); session ID random, **never a hash of user agent, headers or IP** (no fingerprinting); runs under PECR Sch. A1 para. 5 only while its conditions hold (statistics only, processors only, disclosed, opt-out honoured; no events after an objection or with Global Privacy Control) (#DL163); documented in DPIA; feeds POL-08 signals | M | 7 | S | SEC-08, POL-07 | DoD-PS, DoD-LM; DL47 |
| COM-02 | As the **product lead** I want a learning-KPI dashboard (pre/post gains, retention re-checks) so that learning, not engagement, drives decisions | Aggregates only; min cohort size before display | S | 8 | S | ACA-11 | DoD-LM; DL47 |
| COM-03 | As the **product lead** I want price-test infrastructure for premium arms so that willingness to pay (H2) is tested | Feature flags; no paywall on core evidence | S | 8 | M | — | FM-B Commercial (S); DL48; R8 |
| COM-04 | As an **educator** I want dashboards and classroom licences so that I can use the product with 18+ students | — | W | L | L | — | FM-B (W, Phase 2a) |
| COM-05 | As a **professional team** I want a Pro tier (claim export, change alerts, team reporting) | — | W | L | L | — | FM-B (W, Phase 3) |

---

## 10. Stage 8: production readiness

### EP-31 Trust and accountability pages (`trust`) — skeleton Stage 2, content Stage 8

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| TRU-01 | As a **visitor** I want an About page naming the editorial lead, disclosing funding and listing the advisory board so that I know who stands behind the evidence | Named person; funding sources; advisory members from neutral bodies; endorsement line "an Ikarus AI Labs initiative" | M | 8 | S | **BLOCKED: EXT-02, EXT-04** | B§11.2 rule 7; DoD-ACC; DL38, DL57; C33 |
| TRU-02 | As a **visitor** I want a Methods page (evidence classes, confidence bands, maturity rules, autonomy rubric, re-verification schedule) so that I can audit how profiles are built | Links to POL-11, POL-14 | M | 8 | S | POL-11, POL-14 | DoD-ACC; DL20 |
| TRU-03 | As a **visitor** I want the editorial and content policy (incl. information-hazard principles at summary level) published so that boundaries are public | Summary does not itself provide uplift | M | 8 | S | POL-01, POL-02 | DoD-ACC |
| TRU-04 | As a **visitor** I want the corrections policy and a correction-request form so that I can report errors | Form submissions private to staff (not U2U); acknowledgement; SLA | M | 8 | S | POL-09, OBV-03 | DoD-ACC |
| TRU-05 | As a **visitor** I want an accessibility statement so that I know conformance status and how to report barriers | Based on PRD-01 audit | M | 8 | S | PRD-01 | DoD-A11Y |
| TRU-06 | As a **visitor** I want a Licences page listing 3D/2D attributions, NOTICE texts and change statements so that licence obligations are met publicly | Generated from registers | M | 8 | S | PRD-04 | B§12; DoD-3D |
| TRU-07 | As a **visitor** I want privacy notice and 18+ terms (controller identity, complaints route, no public profiles, no ad SDKs) so that I understand my rights | Counsel-reviewed; complaints route per POL-18 with escalation to the Information Commission (#DL164, #DL167); erasure timing (one month; underage immediately) | M | 8 | S | **BLOCKED: EXT-02, EXT-03** (EXT-18 closed) | DoD-PS; U18 B10 |
| TRU-08 | As a **visitor** I want non-affiliation and "not a professional certification" disclaimers so that I don't misread endorsements or credentials | Site-wide footer and badge pages | M | 8 | S | — | B§11.2 rule 10; DL46; R20 |
| TRU-09 | As a **visitor** I want the privacy notice to explain the analytics and give me a simple opt-out so that I can object free of charge | `/privacy#analytics`: statistics-only purpose, what is stored on the device, processors, retention; one-click opt-out toggle honoured at once and remembered on the device; Global Privacy Control honoured; also discloses the age-screen retry token and its basis once counsel confirms it (EXT-07) | M | 8 | S | COM-01, TRU-07 | U18 B12; #DL163; DoD-PS |

### EP-32 Production readiness (cross-cutting) — Stage 8

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| PRD-01 | As a **keyboard / screen-reader learner** I want an independent WCAG 2.2 AA audit passed, including 3D, graph, case-study and concept views, so that the product is usable by everyone | No open AA failures; report filed | M | 8 | M | **BLOCKED: EXT-20** | DoD-A11Y; DL43 |
| PRD-02 | As the **tech lead** I want every shipped 3D asset verified against measured device budgets on reference devices in the production build so that DoD-3D is met | Report per asset | M | 8 | S | PERF-02 | DoD-3D |
| PRD-03 | As the **tech lead** I want web performance budgets verified on reference devices in production configuration so that real users get the agreed experience | PERF-01 budgets met on all key routes | M | 8 | S | PERF-01 | — |
| PRD-04 | As the **asset reviewer** I want 100% licence-register completeness (2D, 3D, concept, provenance) so that no asset ships without a record | Automated report shows zero gaps | M | 8 | S | STU-07, STU-10 | DoD-3D, DoD-MIL, DoD-X2; DL40 |
| PRD-05 | As the **DPO** I want the final LTBA record and DPIA signed and child-signal monitoring live so that the adult baseline is complete | Signed DPIA; monitoring dashboard active; removal process tested end to end | M | 8 | S | POL-07, POL-08, AUTH-05, COM-01, **BLOCKED: EXT-07** | DoD-PS; DL08 |
| PRD-06 | As the **client** I want a naming gate so that no public launch, marketing spend or app-store listing happens under "RobotID" before clearance (or under an approved alternative if "RobotID" is not cleared) | Release checklist blocks public launch until EXT-01 result + EXT-22 decision; name swappable via config (DS-01) | M | 8 | S | **BLOCKED: EXT-01, EXT-22** | B§16; DoD-NM; DL56, DL60; C01 |
| PRD-07 | As the **editorial lead** I want a D&N DoD audit (ES§11 table, every labelling surface incl. share cards and OG images) so that the client's first-release DoD is verifiably met | Checklist signed per ES§11 row | M | 8 | S | DNM-01–DNM-13 | ES§11; DoD-X1–X4 |
| PRD-08 | As the **editorial lead** I want a corrections-process drill (report → fix → log → Home/Observatory) so that the process works before launch | Drill evidence recorded | M | 8 | S | TRU-04 | DoD-ACC |
| PRD-09 | As the **editorial lead** I want external policy review sign-off (information-hazard policy, case-study policy, concept policy) so that the launch policy set is externally checked | Sign-off records | M | 8 | S | **BLOCKED: EXT-12, EXT-13** | IIA Stage 8; DL27 |
| PRD-10 | As the **delivery lead** I want a load test and egress forecast at expected launch traffic so that cost and capacity are known | Forecast vs Supabase Pro quotas and CDN; alert thresholds set | S | 8 | S | OBS-03 | C39; R11 |
| PRD-11 | As the **delivery lead** I want a launch runbook with go/no-go checklist and rollback so that release is controlled | Go/no-go = all M stories done + DoD mapping (§13) green | M | 8 | S | — | B§15 |

### EP-33 Explicitly out of the first public release (cross-cutting) — Later phases or never

Listed so that they are not re-proposed without their conditions. Conditions come from the feature matrix (internal) Matrix B.

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| OUT-01 | As a **learner** I want an AI tutor or chat so that I can ask questions | Only Phase 2+ with grounding on published claims, refusal policy, logging, DPIA; client decision DL11 | W | L | L | DL11 | FM-B; DL10, DL11; C09 |
| OUT-02 | As a **learner** I want comments, forums or shared content so that I can discuss with others | Only with OSA risk assessment, moderation, children's access assessment, counsel | W | L | L | — | DL09; C07; R18 |
| OUT-03 | As a **learner** I want a public profile so that others see my achievements | Not planned (OSA scope) | W | L | M | — | DL09 |
| OUT-04 | As a **learner** I want physics simulation of robots so that I can test behaviour | Phase 2+ after licence and maturity review of MuJoCo WASM ports | W | L | L | — | FM-B; DL41; C46 |
| OUT-05 | As anyone I want 3D of military or security systems | **Never** (client instruction) | W | — | — | — | B§12–13; DL28 |
| OUT-06 | As a non-English speaker I want localised content | After non-English competitor and privacy-law scan | W | L | L | EXT-19 | FM-B |
| OUT-07 | As a 14–17-year-old student I want school-provisioned access | Phase 2b only after Gates A + C and legal review; client decision DL07 | W | L | L | DL07 | B§5; C42 |

### EP-34 Be ready: readiness hub and paths (`ready`, `academy`, `cases`) — Revision 2.8

The client's aim (#DL169): people defend themselves by being ready for what robots bring to their work, homes and society. Readiness pages assemble evidence profiles, Academy paths, case studies and D&N pieces; they add no new content type. Boundaries (#DL172): protective only, awareness level for conflict, no scores (#DL173).

| ID | Story | Acceptance criteria | Pri | Stg | Size | Depends on | Trace |
|---|---|---|---|---|---|---|---|
| RDY-01 | As a **visitor** I want a **Be ready** hub (`/ready`) so that I see the three ways robots may affect me and where to start | Three cards (Work and career, Home and personal safety, Conflict and security), each with a one-line promise and its latest evidence; static with ISR; axe clean; linked from Home and primary nav | M | 2 | S | — | #DL171; B§6 |
| RDY-02 | As an **adult in work** I want to see which kinds of task robots and physical AI are deployed, piloted or only demonstrated for, so that I can judge my own exposure | `/ready/work`: task groups with an evidence band (deployed / piloted / demonstrated only / no evidence) built from published claims (`deployment` claims tagged with a task group); every band links its sources and dates; **no score for a person or job title**; empty bands say "no evidence yet" | M | 2 | M | STU-02, EVD-01 | #DL170, #DL173; CL4 |
| RDY-03 | As an **adult in work** I want a short **Work and career** readiness path so that I know what to do next | 4–6 lessons: demo vs deployment, reading a robot claim, complementary skills, planning a move, where to find training; retrieval questions; uses the ACA engine when it exists, plain pages until then | M | 2→5 | M | RDY-02, ACA-01 (later) | #DL170 |
| RDY-04 | As a **reader** I want "Demo or deployment?" before the Academy is built so that I practise the core skill now | CSC-02 and HOME-01 brought forward (§11.0); first item from a published profile | M | 2 | M | CSC-02, HOME-01 | #DL174 |
| RDY-05 | As a **household member** I want a **Home and personal safety** page and path so that I can secure my devices and act if a robot, drone or device is misused against me | `/ready/home`: securing your own home robots, cameras and drones; recognising misuse (surveillance, stalking, harassment, hacking); documenting; reporting routes and rights (UK first); **no counter-drone or disabling instructions**; counsel-reviewed | M | 5 | M | POL-19 (new), EXT-23 | #DL170, #DL172 |
| RDY-06 | As a **citizen** I want a **Conflict and security** page and path so that I understand robots in war without panic or manipulation | `/ready/security`: verified capabilities of military and security systems (text and 2D only, B§13), autonomy and human control, law and treaties, manipulated or out-of-context robot footage, links to official civil-protection guidance; awareness level only; policy review and second approval mandatory | M | 7 | M | POL-19, MIL policy stories | #DL170, #DL172; B§13 |
| RDY-07 | As a **learner** I want readiness case studies so that I practise real decisions | At least one case per area, e.g. "Your employer pilots warehouse robots", "A drone keeps hovering over your garden", "A viral clip claims an autonomous robot attack"; rubric feedback | M | 6 | M | CSE-01 | #DL170; B§10.1 |
| RDY-08 | As an **editor** I want a readiness tag on claims and profiles (work / home / security, plus task group) so that readiness pages assemble themselves from reviewed evidence | Tag set in the Studio; included in the published snapshot; changing it reopens review | S | 2 | S | STU-02 | #DL171 |
| RDY-09 | As a **learner** I want readiness progress in my private Profile so that I see which areas I have covered | Private only; no ranking | S | 5 | S | PRF-01 | #DL170; DL09 |
| RDY-10 | As anyone I want instructions to disable, jam, capture or hack robots or drones | **Never** (protective readiness only; legal and information-hazard reasons) | W | — | — | — | #DL172; B§3 |

New supporting items: **POL-19** readiness content policy (protective-only rule, awareness-level conflict content, jurisdiction notes, review route; Must, Stage 2) and **EXT-23** counsel review of home-safety legal content (UK first; blocks RDY-05 publication). They are counted under EP-01 and EP-02 respectively (POL-19 adds one Must story to EP-01) and are not in the EP-34 totals.

---

## 11. Release plan

### 11.0 Next build slices (Revision 2.8, #DL174)

**Progress (2026-12-11; history only, current status is in §11.0a below):** built — RDY-01 Be ready hub, RDY-04 "Demo or deployment?", RDY-08 kind-of-work tag (Studio and published snapshot), RDY-02 Work and career page (first cut). Also built (2026-12-12): RDY-03 Work and career learning path (five lessons with retrieval questions, `/ready/work/path`) and POL-19 readiness content policy (draft, `docs/editorial/readiness-content-policy.md`; public summary on `/content-policy`). RDY-07 readiness cases started (2026-12-12): two Work and career cases at `/ready/cases`; Home and Conflict case outlines wait for their reviews (`docs/editorial/drafts/`). RDY-05 Home and personal safety and two Home/Conflict RDY-07 cases in signed-in early access at `/ready/members` (owner decision 2026-12-12, readiness content policy §9), not on the open site; reviews still due. Studio draft: staff preview at `/studio/drafts/home-safety` with a Markdown review copy for counsel (EXT-23). Slice 2 is complete in code; the lesson text still needs an editorial review by someone other than the author. Also built (2026-12-11): updating published profiles as new reviewed versions, retiring published claims, public corrections log (`/corrections`, DL38) and withdrawal by a senior editor; private report-an-error form with a Studio inbox. **Phase 4 increment 1 (2026-12-13, immersive_redesign.md §5):** first cut of RDY-09 and the ADR-010 scoring path: the Work and career lesson checks are practice quizzes published from the Studio, a signed-in reader may save answers, the `score-attempt` Edge Function scores them as `scoring_service`, and `/journey` shows the reader's private practice record. Practice creates no evidence (CPF rule 3); ACA held-out banks, evidence, progress and ranks remain open. **Data rights (2026-12-14):** PRF-04 export (`export_my_data`), PRF-05 self-service deletion on `/profile` (14-day grace window) and PRF-07 complaint form on `/privacy#complaint`. **Rights queue (2026-12-14):** explicit Art. 17 request on `/profile` (`request_erasure`), AUTH-08 admin queue at `/studio/admin/accounts` (complaints and requests, deadlines, overdue flags, forward-only status, extensions, email/post logging, erasure on request) and the AUTH-05 removal screen. Not yet: scheduled overdue alerts and email acknowledgements. **Assessed checks (2026-12-14):** engine for ACA-02/ACA-03 (held-out banks, attempt limits, 7-day re-check), ACA-04/ACA-05 (levels and ranks server-side, placeholder thresholds) and PRF-01 (levels and milestone on `/journey`). Content is the open item: the banks (EP-21) must be written, reviewed and imported, and thresholds calibrated. **Scheduled deletion jobs (2026-12-15):** `ops.purge_pending_deletions` and `ops.purge_auth_users` run daily under pg_cron (schedules created by `ops.schedule_maintenance()`); erasure now removes the `auth.users` row too, at once for underage removal and erasure on request (ADR-016). **Core badges and the Academy framework (2026-12-16):** ACA-06 (the eight core badges, awarded server-side from confirmed levels only, each recording the evidence it rests on, never revoked, with lenses unlocked by badges) and ACA-12 (`/academy`, the public competency-framework page with the five competencies, four levels, five ranks, the eight badges and the separate Dreams & Nightmares achievements). Criteria and thresholds are placeholders pending learning-design calibration; special achievements are catalogue-only until the D&N challenge engine exists.

Slices 1-3 are built (2026-12-11 to 2026-12-16; see Progress above): **"Demo or deployment?"** and the **Be ready** hub (RDY-04, RDY-01), the **Work and career** path with the readiness content policy (RDY-02, RDY-03, RDY-08, POL-19), and published-profile versions, withdrawal and corrections (remaining STU stories). The Phase 4 learning increments are built as well: practice quizzes, assessed checks with levels and ranks, data rights, the rights queue, scheduled deletion jobs, core badges and `/academy`.

What remains, in order (revised 2026-12-24):
1. **Release gates that the live site has already outrun** (no new feature work needed, but each blocks the closed beta): ~~a recorded decision on the site's status and indexing~~ (recorded 2026-12-18: stays public and indexed, owner accepts the risk; architecture_overview.md §0.1, risk 1); the CSP nonce spike (SEC-06); the tracker allow-list build check (SEC-08; first cut added, see §11.0a); the production project and restore drill (PLT-03, OBS-05; the workflow exists); pointing Hostinger at the `live` branch, so the web deploy waits for CI and the migration (built 2026-12-28; owner action, release runbook §4); ~~the hosting ADR (D1)~~ (ADR-017, 2026-12-18).
2. **Learning content, because the engine is built and the content is not:** the assessed-check banks are live at all three levels (EP-21); calibrate pass marks, rank thresholds and badge criteria (ACA-04 to ACA-06). Until then label awards as provisional.
3. **Editorial review, which is now the bottleneck for the catalogue:** import and review the 26 prepared profiles that are not published; approve the autonomy definitions (POL-11) and enter the assessments (CNT-10); add independent sources, since every published claim is the maker's own; record the licence reviews for the prepared 3D models. The Research Engine (EP-18) only if hand-curation cannot keep up.
4. **Home and personal safety** (RDY-05), after counsel review (EXT-23); signed-in early access exists at `/ready/members`, the open launch waits for the reviews.
5. **Conflict and security** (RDY-06), after policy review.

Then the remaining learning paths, more scored case studies (the engine and the first case are live), and Dreams & Nightmares concept content continue as planned.

### 11.0a Status by epic against the roadmap (2026-12-16, last updated 2026-12-28)

Epic-level only; story-level status is in the prose above (§11.0 is not updated after 2026-12-16; this table is the current status). "Built" means in `main` with tests; it does not mean content is complete or reviewed.

**Snapshot (2026-12-24, `main` at `5b5cb2e`, live and in step with `main`; database line updated 2026-12-28).**

| Measure | Now |
|---|---|
| Published robot profiles | 39, of 65 prepared (updated 2026-12-31). Three categories were added on 2026-12-31 (space, ocean, in-body and micro robots); they stay empty until their first profiles are reviewed |
| Published claims | 139, **all manufacturer documented**. No independently verified, research or press claim is published yet; none is past its re-check date |
| Autonomy assessments | 25 drafts written (`docs/editorial/autonomy-drafts.md`), none published yet: all 24 live profiles say they have not been assessed |
| Assessed checks | Recognise, Apply and Decide banks live for all five competencies (Decide since 2026-12-29) |
| Scored case studies | 1 live |
| Real-robot 3D models | 0 published; prepared models are waiting for licence review |
| Database | 78 tables, 77 migrations, 51 pgTAP files (1,451 assertions); staging project only, no production project |

**What holds the release back** is mostly review and outside decisions rather than code: counsel, the naming check, the accessibility audit, and editors' review time.

**Sequence note.** The plan ran Stage 2 → 3 (3D PoC) → 4 (Universe and Research Engine) → 5 (Academy). Delivery instead went learner-first after the first profiles: Academy scoring, badges and data rights were built before the 3D asset pipeline and the Research Engine. This is acceptable because those stages do not block the learning path, and it matches the readiness re-ordering of #DL174. It leaves the Research Engine (Stage 4), Dreams & Nightmares (Stage 7) and device testing for 3D (Stage 3) as the largest unbuilt engineering areas, and it means the first-release critical path (§12) is now content, review and external gates rather than engineering.

| Epic | Status | Notes |
|---|---|---|
| EP-01 Policies | Partial | POL-19 drafted (`docs/editorial/readiness-content-policy.md`). The other policies are held outside this repository; sign-off status cannot be verified here |
| EP-03 Delivery set-up | Not verifiable here | Internal |
| EP-04 Platform | Built, gaps | Monorepo, CI, migrations, typegen with drift check, seed. Gaps: PLT-06 preview deployments; PLT-03 production: the manual, reviewed `deploy-db-production` workflow exists (2026-12-18), but the production project, its environment protection and the first restore drill are owner actions not yet done. Web deploys run on Hostinger as soon as `main` changes, without waiting for CI or the migration (ADR-017 update, 2026-12-24); the fix is built (2026-12-28: a `live` branch that moves only after both succeed) and takes effect when the owner points Hostinger at it (release runbook §4). `live-site.yml` flags drift from `main` |
| EP-05 Auth and age screen | Built | OTP sign-in, neutral age screen, staff MFA, underage removal, rights queue. Registration is by invitation unless an admin opens it (2026-12-31, `/studio/admin/registration`). AUTH-03 (anonymous progress, S) not built |
| EP-06 Security and RLS | Mostly built | SEC-01 to SEC-05, SEC-07 to SEC-09, SEC-11, SEC-12 built (SEC-11: limits listed in `supabase/README.md`; the hosted Supabase Auth limits are a dashboard setting and still to be checked). SEC-06 partial (CSP uses `unsafe-inline`; spike 2026-12-16: Next's experimental SRI with `script-src 'self'` blocked the inline bootstrap scripts and broke hydration on every route, so the only remaining route is nonces with dynamic rendering of all pages, which gives up static caching), SEC-08 (completed 2026-12-31): `tools/origin-check.mjs` refuses tracker packages, also those other packages install, third-party resources in pre-rendered pages, and any unlisted web address in the scripts and styles sent to browsers; the browser tests check that pages, the signed-in and Studio ones included, load only from this site and Supabase; the CSP blocks the rest, which a test confirms, SEC-10 pen test not done |
| EP-07 Design system | Built | `packages/ui`; labels and notices in use |
| EP-08 Studio core | Partial | Entities, sources, claims, review and publish (state-aware profile page, 2026-12-28), corrections, withdrawal, roles, accounts, lessons, checks, reports, drafts. 3D model and licence registers built (2026-12-20). STU-08 (2026-12-29): concepts are proposed in `/studio/concepts`, and none can be drafted before the editorial lead approves it. STU-09 (2026-12-29): an approved concept's elements, each with a tier, a verified quote unless fictional, and what a hypothetical one is projected from, in `/studio/concepts/[id]`; then the Dream, Nightmare and Dual use texts, the safeguards, the science panels, submission and every review, and publishing and withdrawing by a senior editor. STU-10 for still images (2026-12-29): each image of a concept has a record of how it was made and under which rights, a review by someone else against seven checks, and one approved main image is needed before the concept can be submitted. Not built: the register for concept 3D models and clips (STU-10, with C3D), AI marks inside the image files, and the remaining 2D register (STU-07). STU-14 (2026-12-29): an editor can require an external review of a profile, which then cannot be approved or published until a senior editor records the signed review of that version. Case studies and concepts will need the same gate when they get an approval step; until then Dragonfly and the first concepts are not covered. STU-11 (2026-12-29): editors set the five content-policy flags that apply to a profile, senior editors clear them, and a robot flagged 2D only offers no 3D view anywhere on the site. Since 2026-12-30 a profile flagged for distressing content opens with a note the editor wrote, a way to skip and support contacts (DS-08); the note is reviewed and published with the version, and such a robot is left out of "Demo or deployment?" and the daily question. Not built: the flags for concepts and their images |
| EP-09 Observability | Started | OBS-01 first slice (2026-12-19): structured, scrubbed JSON server logs with request IDs, failed Supabase calls and render errors; no third-party provider. OBS-02 mostly built (2026-12-19): `/health` (database reachability, cached 30 s, no details) and `live-site.yml` every 6 hours: 10 public routes, health, sign-in form, signed-out redirects for `/profile` and `/studio`. Quiz submit is covered in CI only (needs a test account; not run against production). OBS-06 incident runbook written (2026-12-19, see EP-32). Not built: log retention/DPIA entry, alerting beyond failed GitHub runs, cost alerts (OBS-03), RUM (OBS-04) |
| EP-10 Accessibility and performance | Partial | A11Y-01 (axe in CI) built; PERF-01 JS budget and 3D-at-start check in CI (170 KB limit met: about 137–149 KB; corrected 2026-12-19); LCP/CLS lab check in the Playwright suite (2026-12-18); INP real-user only (OBS-04) |
| EP-11 to EP-13 3D and assets | Partial | `packages/viewer3d` with original procedural models on `/explore`. `tools/asset-pipeline` first slice (licence, policy and budget gates; 2026-12-18). Added 2026-12-20: `/studio/models` with licence records and budget checks, the public model view on profiles, `/licences`, and nine illustrative models so every body form has one (14 since 2026-12-31: underwater vehicle, planetary rover, free flyer, in-body capsule, self-driving chair). No licensed model is published yet: the licence reviews are waiting. Since 2026-12-30 licence records have their own page (`/studio/models/licences`), both pages open with what waits for this person, and each model and record links to the other. A profile without a licensed model shows our own drawing of that kind of body, labelled as an illustration. No device-budget measurements or concept assets |
| EP-14 PWA | Manifest only | No service worker |
| EVD-04 / POL-14 re-verification | Built (first cut, 2026-12-19) | Due dates computed per claim from a draft 6 / 12 / 36-month schedule (policy parameter, pending the property vocabulary, D14); shown on profiles and published on `/methods`; Studio queue (STU-13: claims, and since 2026-12-30 the concepts whose evidence changed) and re-verify action. Open: the daily flag job and source re-fetch (RE-06), Observatory counts (OBV-04) |
| EP-15 Catalogue | Mostly built | Universe, profiles, category guide, search and filters (CAT-01, CAT-02), Compare (CAT-06; built for 2–3 robots, per screen_map S-05 and design_system §5.14, not the 2–4 in the story). CAT-05 and the conflict half of DS-10 (2026-12-29): when a profile publishes different values for one measurement, they stand side by side with sources and dates; Compare marks the cell and the Observatory lists them. Worked out from the published claims, so the `conflict_sets` of database_design §7.4, with an editor's resolution and a cap on confidence, are not built. CAT-15 (2026-12-29): each published profile has its own share card with the maturity label and the non-affiliation note. CAT-04 (2026-12-30): a profile links to the maker’s own page near the top and lists every page it quotes under "Original sources". 24 profiles were live on 2026-12-20 (EP-19). CAT-01 (2026-12-31): a search box on every page opens a robot by name, maker or kind, matched in the browser; `/universe` and Home show new robots and what changed, from publication records. Nothing is ranked by visits: the site counts none (COM-01, TRU-09) |
| EP-16 Evidence model | Mostly built (corrected 2026-12-23) | Verbatim quote check, versions, evidence classes. EVD-03 (2026-12-23): superseded values stay on the profile with start and end dates, from the second version on. EVD-08 (2026-12-23): each claim names its kind of source; senior editors set the state-linked mark, whose definition is still to be approved. EVD-07 (2026-12-31): an editor marks a contested claim as "Allegation, disputed" with what the other side says; the profile then needs a signed external review, which cannot be dropped while the mark is there. The procedure itself (POL-13) still needs its legal sign-off (EXT-11). EVD-05 (2026-12-23): autonomy per use, with supervision, teleoperation and claim references. Still to do: approve the draft definitions (POL-11), assess the published profiles (CNT-10), then make an assessment required for publishing |
| EP-17 Connections | Started (2026-12-20) | First slice: CON-03 by construction (the graph is built only from published snapshots, whose capability claims now carry their class and status), CON-02 list view by capability, CON-01 2D graph (server-computed two-column layout, solid = demonstrated, dashed = claimed or target) at `/universe/connections`; profiles link to their classes. Studio: capability classes (`/studio/capabilities`, senior editors manage; eight starting classes), a class per capability claim on draft profiles, and the import links classes (every prepared capability claim classed). Simplified from database_design §7.6: `robot_capabilities` is derived from the claim links; capability-to-capability edges, AI-model and organisation nodes, and the analytics events are not built yet |
| EP-18 Research Engine | Not started | |
| EP-19 Seed content | Partial | The 20-profile target (CNT-01) is met: 24 were live on 2026-12-20, from 25 prepared. On 2026-12-23, 25 more were prepared from the makers' own pages, making 50 (list in `docs/editorial/README.md`); they still have to be imported and reviewed. The software-stack claims prepared since then still have to be imported into the published profiles. Entry guides from the makers' own pages (2026-12-19/20, `docs/editorial/`): twelve ready for editors (Spot, ANYmal, Go2, G1, Franka Research 3, Booster T2; and, added 2026-12-20 for the thin categories logistics, agriculture and delivery, Boston Dynamics Stretch, Unitree B2 and H1, Kinova Gen3, Naïo Oz, Starship robot), Apollo 2 on hold (no source for its status). The ready ones can be loaded in Studio → Import a profile (`/studio/import`): the editor pastes the live page text and the draft is created with every quote checked, then reviewed as usual. From the CNT-07 list, Booster T1 is no longer on the maker's site (T2 instead) and UR5e has no specifications on its official page |
| EP-20 Academy engine | Built, placeholders | Practice and assessed checks, 7-day re-check, levels, ranks, eight badges, `/academy`. Thresholds are placeholders. Not built: ACA-08 and ACA-09 (special achievements are catalogue-only), ACA-10 lenses beyond unlock records, ACA-11 pre/post instruments. ACA-01 paths live under `/ready`, not `/academy/paths/...` |
| EP-21 Item banks | Started (2026-12-21) | ACN-03 first slice: Recognise banks for all five dimensions (16 questions each, 6 drawn) were reviewed and are live at `/ready/checks` since 2026-12-21. Second slice: Apply banks of the same size were reviewed and are live since 2026-12-22. The Studio refuses a bank with no recorded review, more or fewer than one right answer, or answers that can be guessed by length. Third slice: Decide banks (16 questions each, four options) were reviewed and are live since 2026-12-29. Not started: ACN-01 paths beyond Work and career, ACN-04, ACN-05. Difficulty is not piloted and thresholds are not calibrated |
| EP-22 Profile | Mostly built | PRF-01, 04, 05, 07 built. PRF-02 (2026-12-28): each earned badge shows the confirmed results behind it, with Dreams & Nightmares achievements in a row of their own (none can be earned until ACA-09). The same change fixed a fault that had hidden badges from signed-in readers since the feature shipped; PRF-03 first cut (2026-12-18): analytics opt-out, reduced motion, prefer 2D, text size. Content notes (2026-12-31): a reader can have the note on robot pages and case studies folded to one line that opens; it is never removed, and Dreams & Nightmares always shows it in full. Email preferences wait for the first emails they would control |
| EP-23 Case engine | Started (2026-12-21) | First slice, from import to score: CSE-01 player at `/case-studies/[slug]`, CSE-03 rubric scoring on the server for R1 to R6 (the Edge Function replays the path first), CSE-05 step log with no time limits, and a CSE-06 debrief that links decisions to published claims (second slice, 2026-12-21: resolved each time the case is read, so a withdrawn claim drops out). CSE-08 content notes before a case or one stage, with a summary, a skip that is never recorded, and UK support contacts (second slice). CSE-04: one private reflection per case, never scored, which the reader can change, delete and export (2026-12-22). Cases are imported in `/studio/cases`, which refuses one with no recorded review or a key that rewards choosing everything. A scored case now feeds ranks, so the third rank can be reached; any scored case counts whatever its level, and none raises a competency level, until calibration. Not built: CSE-02 and CSE-07 (`dn_seven_stage` scoring and R7), a named alternative case on skip, an editor-maintained support list. The first case, "The cobot near miss" (CSC-01), was reviewed and is live since 2026-12-22 |
| EP-26 Observatory | Started (2026-12-22) | First slice at `/observatory`: OBV-01 changes by month, OBV-02 status moves in both directions and a status board, OBV-03 corrections counted and linked, OBV-04 part (categories, evidence classes, overdue re-checks; no regions or gap records). OBV-05 is not needed yet: changes are computed from immutable versions, except that a withdrawn profile leaves past months. Linked from the Universe and corrections pages; the header has no room for an eighth destination. Measurements whose published values differ are listed under coverage and gaps (2026-12-29). Not built: OBV-06 governance tracker, the military filter (no such profile is published) |
| EP-24, EP-25, EP-27, EP-28 Cases, Dragonfly, D&N | Started, no concepts yet | D&N hub with rules and labels. DNM-03 in part (2026-12-29): a page for each published concept at `/dreams-nightmares/concepts/[slug]`, listed on the hub, but no concept is published yet. DNX-01 (2026-12-29): a prepared draft can be imported into an approved, empty concept at `/studio/concepts/[id]/import`; no draft has been reviewed yet. DNM-06 (2026-12-30): the fiction label is on every page that shows a concept, in every image caption, in link previews and in the pixels of the share card. A unit test refuses a new page that reads a concept without it, and the integration test checks each surface as a reader sees it. That the label is readable on an uploaded picture itself is still one of the image reviewer's seven questions. DNM-12 (2026-12-30): tests confirm that a published concept is in no list of robots, changes or corrections. DNM-13 (2026-12-30): a published concept becomes due for review when a newer copy of a source no longer contains its quote, or when a robot claim resting on the same source is retired; an editor who did not write it says why it still holds, or it goes back to draft. Meanwhile readers see "Source under review" beside the statement. Conflicts between claims do not raise one yet, and pages are not fetched again automatically (RE-06). STU-12 for concepts (2026-12-30): a withdrawn concept keeps a notice at its address, without the reason. STU-10 (2026-12-30): the Studio dashboard lists concepts whose images wait for a review. DNM-10 (2026-12-29): the five labels are explained at `/methods#futures-and-concepts` (decision SM-2), linked from the hub, the fiction banner and the legend on every concept page. DNM-07 (2026-12-29): `/dreams-nightmares/foundations` lists the real elements behind each published concept, with their sources and the published robots whose claims cite the same page. DNM-08 (2026-12-29): `/dreams-nightmares/safeguards` lists the safeguards of every published concept, and is empty until there is one. DNM-02 (2026-12-28): `/future-robotics` redirects to it. Two readiness cases under EP-34 |
| EP-29 Home | Mostly built | HOME-01 (2026-12-28): one published robot a day, with the answer and its evidence behind a disclosure. HOME-03 (2026-12-28): the latest updates, corrections and withdrawals. HOME-02 (2026-12-29): a signed-in reader's next step, fetched in the browser so it is never in the cached page. HOME-04 part (2026-12-29): a senior editor picks the featured case study in `/studio/cases`; nothing shows until one is picked. Not built: the featured D&N piece, which waits for the first reviewed concept or article (DNM-03, DNM-09) |
| EP-30 Measurement | Not started | |
| EP-31 Trust pages | Built, content pending | About, methods, content policy, corrections, accessibility, licences, privacy, cookies, terms, acceptable use, each with a status in `lib/policies.ts` (all drafts; see `docs/compliance/baseline.md`). Counsel review (EXT-02, EXT-03) and named editor (TRU-01) outstanding. TRU-02 (2026-12-23): the methods page explains how a profile is checked, maturity rules, confidence and claim labels, kinds of source, autonomy, re-checks and a glossary; all of it is still a draft to approve. TRU-06 (2026-12-29): the open-source notices are generated from the installed packages on every build and shown at `/licences/open-source`; 3D models are listed from their licence records |
| EP-32 Production readiness | Started (2026-12-19) | PRD-06 and PRD-11 first cut: release gates in `release/gates.json` (from §11.1 and §13), checked in CI by `tools/release-gate.mjs`, which refuses a stage while any of its gates is open and refuses the public release until the name is `cleared`; manual, reviewer-gated `release.yml` marks a stage with a tag; working title through `NEXT_PUBLIC_PRODUCT_NAME`; `docs/release/runbook.md` (go/no-go, deploy order, rollback). OBS-06 incident runbook (`docs/release/incident-runbook.md`: roles incl. comms owner, severity, content, breach with the 72-hour Information Commission timeline, security, outage) and STU-12's withdrawal notice at a withdrawn profile's address (2026-12-19). Every external gate is open. PRD-01 to PRD-05 and PRD-07 to PRD-10 not started (most are blocked on external reviews) |
| EP-34 Be ready | Mostly built | RDY-01 to RDY-04, RDY-07 (Work cases), RDY-08, RDY-09 first cut. RDY-05 and RDY-06 gated on review; Home material in early access only. Safety standards (2026-12-31): every robot page records what is documented about safety standards and who says it, with no verdict, and an empty record is called a gap in our work. The guide `/ready/home-robot-safety` answers "How can I be sure that a robot is safe when bringing it into my home?" and is linked from Home, the Academy, the Universe, About and Methods. It is on the open site and belongs to Home and personal safety, and the owner decided on 2026-12-31 to release it before counsel review (EXT-23), which is still wanted (readiness policy §10) |

### 11.1 Increments

Indicative only. Sprints are assumed to be two weeks; no calendar dates are implied (see §14 for assumptions).

| Increment | When (relative) | Audience | Scope | Entry gate |
|---|---|---|---|---|
| **A. Internal alpha** | End of Stage 3 | Staff only (Studio roles) | EP-04–EP-10 foundation; Studio core workflow; PoC viewers (licensed + concept); 2D profile template | RLS suite green (SEC-02); audit log live; no public routes indexed |
| **B. Editorial preview** | End of Stage 5 | Staff + advisory board + external reviewers (read-only accounts) | Catalogue with curated profiles in staging; Academy engine with first paths; concept briefs in draft | Profiles pass DoD-EV / DoD-PRF in staging; reviewers onboarded |
| **C. Closed adult beta** | Late Stage 7 | Invited adults (≤ a few hundred), 18+ screen, no marketing, product shown under a neutral working title | All **M** functionality; content complete except items still in external review (Dragonfly withheld until DNC-06 passes); pre/post instruments piloted (ACN-05) | POL-07 DPIA + LTBA signed with counsel input (EXT-07); privacy notice and terms (TRU-07); AUTH-01/05 live; SEC-02 green. **Needs approval** (Decision 3) |
| **R1. First public release (MVP)** | After Stage 8 go/no-go | Public, adults only | **All M stories** (§11.2) and the S stories that made the cut-line; full brief §15 DoD including the D&N first-release lines (#DL85) | PRD-11 go/no-go: every M story done; §13 DoD map green; PRD-06 naming gate passed; EXT-12/13/14 sign-offs filed |
| **R1.x (Phase 1.x)** | After R1 | Public | Could items and any cut Should items: military/security policy-level entries, learning lenses, illustrative motion, Futures lens, speculative facet, HUMMINGBIRD/ABYSS/GUARDIAN 3D, further concept challenges, offline packs, extra cases | Same DoD; EXT-15 for military entries |
| **Later phases (2a, 2b, 3)** | Evidence-gated | Educators, schools, professional teams | Won't items: Open Badges 3.0, educator dashboards, school accounts (Gates A + C), Pro tier, AI tutor (if ever), localisation, GUARDIAN full development (next wave) | Phase gates in market_entry_strategy.md (internal); client decisions DL07, DL11 |

### 11.2 First public release scope

**In (release-blocking, M):** everything marked M in §3–§10. In plain terms:
- **Foundation and safety system:** monorepo, CI, RLS with tests, server-only scoring, audit log, no-threat-score schema guard, no ad SDKs, Editorial Studio with second-approver, uplift test, creation gate, concept editor, licence and provenance registers, corrections.
- **Robotics Universe:** search, five filters, evidence profiles with 11 attributes, claim drill-down, conflicts, ~10 licensed civilian 3D models (Explore + Anatomy) with 2D fallback, ≥ 20 published profiles (17 civil curated + top-up if needed; CNT-06 is S but CNT-01 + CNT-06 together must reach 20 to meet the M row).
- **Research Engine MVP** (staging-only, verbatim spans, content filter).
- **Academy:** seven paths, quizzes, held-out banks, five dimensions, ranks, eight core badges, six special achievements, D&N roll-up, pre/post instruments; private Profile with export and delete.
- **Case Studies:** one engine, 3–5 civil cases, "Demo or deployment?", rubric with exemplars, red-team.
- **Dreams & Nightmares (client DoD):** hub with six subsections; six concepts at brief level; CHRYSALIS and DRAGONFLY fully developed with 3D; SWARM 3D; DRAGONFLY DREAM vs NIGHTMARE comparison; Project Dragonfly case (text/2D); CHRYSALIS and DRAGONFLY challenges; special achievements; 6–8 futures pieces; persistent labelling on every surface.
- **Trust:** About with named editor, funding, policies, corrections log, methods, licences, accessibility statement, privacy and terms.
- **Readiness:** WCAG 2.2 AA audit, measured budgets, licence completeness, LTBA/DPIA signed with monitoring, naming gate, pen test.

**Planned but cuttable (S), in suggested cut order (first cut first):** COM-03 price tests → CAT-15 profile share cards → OBV-04/OBV-05 → PWA-01/PWA-02 → CON-01–CON-03 Connections → CAT-06 Compare → CAT-08 hotspots → AUTH-03 anonymous progress → OBV-01/OBV-02 Observatory dashboard (the public corrections log OBV-03 stays M) → CSC-05 real-incident cases. Cutting any S item moves it to R1.x; it never weakens a DoD line.

**Cannot be cut (client DoD, #DL85):** every DoD-X1 item. If capacity is short, the release date moves rather than the D&N scope or any review gate (S16: "Dragonfly review never compressed").

### 11.3 What stays later

| Bucket | Items |
|---|---|
| Phase 1.x (Could) | AST-08, CAT-09, CAT-11, CAT-12, CAT-13, CNT-05, ACA-10, CSC-06, DNC-09, DNM-14, OBV-06, PWA-04 |
| Later phases (Won't in first release) | CON-04, ACA-13, ACA-14, CSE-09, DNX-07, COM-04, COM-05, OUT-01 – OUT-07 |

## 12. Indicative sequence (relative sprints)

The chart uses relative sprint numbers only. **The axis number is the sprint number (one chart "day" = one two-week sprint); no calendar dates are implied.** Bars overlap deliberately: content and 3D commissioning are long-lead streams that run ahead of the engineering stage that consumes them.

```mermaid
gantt
    title RobotID Stages 1-8 (axis = sprint number, not a date)
    dateFormat X
    axisFormat %j
    section Stage 1 policies
    Policies drafted (EP-01)                    :p1, 43200, 2d
    Staffing and DoR/DoD (EP-03)                :p2, 43200, 2d
    section External gates
    Trade-mark clearance (EXT-01)               :crit, x1, 43200, 12d
    Editorial lead + advisory board (EXT-04)    :crit, x4, 43200, 3d
    Counsel reviews (EXT-07 to EXT-11)          :x7, 129600, 8d
    Content-policy review of policy (EXT-12)    :x12, 216000, 3d
    Dragonfly reviewers booked (EXT-14)         :crit, x14, 216000, 9d
    Red-team + Dragonfly external review        :crit, x13, 1512000, 3d
    WCAG audit (EXT-20 / PRD-01)                :x20, 1857600, 2d
    section Stage 2 foundation
    Platform, auth, RLS, design system          :s2, 216000, 4d
    Editorial Studio core (EP-08)               :crit, s2b, 216000, 4d
    section Stage 3 PoC
    Licensed 3D/2D PoC G1 Spot FR3 (EP-11)      :s3, 475200, 3d
    Concept PoC CHRYSALIS DRAGONFLY SWARM       :crit, s3b, 475200, 3d
    section 3D assets
    Commission contract (AST-01)                :crit, a1, 216000, 1d
    PoC concept models delivered                :a2, 302400, 2d
    Production CHRYSALIS DRAGONFLY SWARM        :crit, a3, 734400, 9d
    2D fallbacks + hero images                  :a4, 993600, 7d
    section Stage 4 Universe + Research Engine
    Catalogue, evidence, Research Engine        :s4, 734400, 5d
    Curated profiles review (CNT)               :c1, 561600, 8d
    Concept foundations verification (CNT-09)   :c2, 734400, 3d
    section Stage 5 Academy
    Academy engine + Profile                    :s5, 993600, 4d
    Paths, quizzes, item banks (ACN)            :c3, 907200, 7d
    section Stage 6 Cases + D&N challenge
    Case engine + D&N template                  :s6, 1252800, 4d
    Civil cases authored (CSC)                  :c4, 1080000, 6d
    Dragonfly case authored (DNC-03)            :crit, c5, 1080000, 5d
    section Stage 7 Observatory + D&N
    Observatory + D&N module + Home             :s7, 1512000, 4d
    Concept briefs + full profiles (DNX)        :c6, 820800, 10d
    Closed adult beta                           :milestone, m1, 1684800, 0d
    section Stage 8 readiness
    Production readiness (EP-31, EP-32)         :s8, 1771200, 4d
    First public release go/no-go               :milestone, m2, 2116800, 0d
```

**Critical path (indicative).** Four chains end at the go/no-go milestone. Any one of them can delay the release:

```mermaid
flowchart LR
    X4[EXT-04 editorial lead] --> POL[EP-01 policies] --> STU[EP-08 Studio gates] --> CNT[CNT-01 curated profiles] --> GO((R1 go/no-go))
    X5[EXT-05 3D funding] --> AST1[AST-01 contract] --> C3D[C3D PoC] --> AST3[AST-02/03/04 production models] --> DNM4[DNM-04 full profiles] --> GO
    X14[EXT-14 Dragonfly reviewers] --> DNC6[DNC-06 external review + red-team] --> GO
    DNC3[DNC-03 Dragonfly authored] --> DNC6
    X1[EXT-01 trade-mark clearance] --> X22[EXT-22 name confirmed: RobotID] --> PRD6[PRD-06 naming gate] --> GO
```

## 13. Definition of Done checklist mapping

Each brief §15 line is satisfied only when every story listed is done and the verification named is on file. PRD-11's go/no-go uses this table.

| DoD line | Satisfied by (stories) | Verified by | Gate stage |
|---|---|---|---|
| **DoD-EV** Evidence | EVD-01–EVD-04, EVD-07, STU-01, STU-04, STU-05, RE-03, RE-10, CNT-01, CNT-03, CNT-09, DS-03, DS-10, CAT-04, CAT-05, POL-01, POL-13, POL-14 | Automated span check; public-view tests; editorial audit of 100% of public claims | 4, re-checked 8 |
| **DoD-PRF** Profiles | CAT-03, POC-08, EVD-05, EVD-06, CNT-01, CNT-02, CNT-04, CNT-10, DS-02, DS-09, SEC-12, POL-11 | Profile completeness report; schema guard; UI test "no single number" | 4 |
| **DoD-MIL** Military and security | POL-03, POC-07, RE-08, STU-02, STU-07, CNT-08, CAT-14, DS-11; (CNT-05, CAT-12 when shipped) | Build check; second-approver log; 2D register report | 3–4 (entries Phase 1.x) |
| **DoD-3D** 3D | POC-01–POC-04, POC-09, CNT-07, CAT-07, A11Y-02, A11Y-03, A11Y-04, PERF-02, PRD-02, PRD-04, TRU-06, DS-09 | Licence register; device benchmark report; accessibility audit | 3, 8 |
| **DoD-DN** D&N strand | DS-04, POL-02, STU-02, STU-03, DNM-09, DNX-05 | Review log; external review of first pieces (EXT-12) | 7 |
| **DoD-X1** D&N first release | DNM-01, DNM-03, DNM-04, DNM-05, DNM-11, DNC-01, DNC-02, DNC-03, C3D-01–C3D-05, AST-02–AST-04, ACA-09, PRF-02, CSE-07, DNX-01–DNX-04, PRD-07 | ES§11 checklist signed (PRD-07) | 7–8 |
| **DoD-X2** Each concept | STU-08, STU-09, STU-10, DS-05–DS-07, C3D-04, C3D-07, AST-06, AST-09, DNM-06, DNM-07, CNT-09, POL-05, POL-15 | Automated concept checks; surface audit; asset review records | 7 |
| **DoD-X3** Project Dragonfly | POL-06, DNC-03–DNC-06, DNX-03, AST-03, DS-08, CSE-08, STU-14 | Seven signed uplift checklists; second-approver log; EXT-14 sign-offs; red-team report | 6–7 |
| **DoD-X4** Challenges and achievements | CSE-02, CSE-03, CSE-07, ACA-07–ACA-09, DNC-07, ACN-04, SEC-03 | Engine regression; rules-engine tests (no consumption triggers) | 5–6 |
| **DoD-CS** Case studies | CSE-01, CSE-03, CSE-05, CSE-06, CSC-01–CSC-04, POL-04 | Red-team report (EXT-13); content-policy review | 6 |
| **DoD-AC** Academy | ACA-01–ACA-07, ACA-12, ACN-01–ACN-03, SEC-03, PRF-01 | Scoring unit tests; RLS tests; badge criteria review | 5 |
| **DoD-PS** Privacy and safeguarding | POL-07, POL-08, POL-18, AUTH-01, AUTH-05, AUTH-06, AUTH-08, SEC-02, SEC-08, POC-11, PWA-03, COM-01, PRD-05, TRU-07, TRU-09, PRF-04, PRF-05, PRF-07 | Signed DPIA + LTBA; cache-isolation test; tracker allow-list | 2, 8 |
| **DoD-A11Y** Accessibility | DS-01, DS-12, A11Y-01–A11Y-05, POC-09, CSE-05, CON-02, PRD-01, TRU-05 | Independent WCAG 2.2 AA audit (EXT-20) | 8 |
| **DoD-ACC** Accountability | TRU-01–TRU-04, POL-09, POL-12, STU-06, OBV-03, PRD-08 | About page review; corrections drill | 8 |
| **DoD-LM** Learning measurement | ACA-11, ACN-05, COM-01, COM-02 | Instruments piloted in closed beta; KPI definitions signed | 5, 7 |
| **DoD-NM** Naming | POL-16, PRD-06, EXT-01, EXT-22 | Counsel clearance letter or approved alternative | 8 |

## 14. Planning assumptions

These are **[Assumption]** for sequencing only and need confirmation (Decision 2).

1. Two-week sprints; Stage 1 policies continue in parallel with Stage 2.
2. Indicative team: 4–5 engineers (incl. one with 3D/R3F depth), 1 designer, editorial lead + 2–3 editors, 2 senior editors able to second-approve, 1 policy reviewer, 1 learning designer, part-time DPO, external counsel, external 3D studio, external reviewers. The binding resource is editorial and review capacity, not engineering (IIA "Net effect").
3. External reviewers can review within two sprints of request when booked ahead (EXT-12–EXT-14).
4. The concept 3D studio can deliver PoC models within two sprints of contract.
5. Content production runs in the Studio from Stage 2 (staging environment), so curated-profile review starts before the public catalogue UI exists.

---

## Decisions requiring approval

> **Approved 2026-12-10 (revision 2.5).** The client accepted every recommendation in this section ("Accept recommendations"). Each item is consolidated in [README.md](README.md) §3 and recorded in decision_log.md (internal) as #DL(90 + n) for README decision n.

1. **MoSCoW refinements to the adopted map (#DL45).** (a) The three sensitive curated entries (OFFSET, ULTRA, K5) follow the Could military row (CNT-05), with a Should top-up (CNT-06) so that ≥ 20 profiles still publish; (b) the public corrections log is Must (OBV-03) while the rest of the Observatory stays Should; (c) CAT-10 "Extrapolated in speculative concept" panel set to Should; (d) all seven learning paths are Must because each core badge needs teaching content; (e) the DRAGONFLY concept challenge (DNC-02) is Must because ES§11 requires "seven-stage challenge live" for each fully developed profile; after Stage 1 reconciliation it is satisfied by Project Dragonfly via a redirect (client to confirm this meets ES§11).
2. **Planning assumptions (§14)**: sprint length, indicative team shape and the staffing plan (DEL-01), including at least two senior editors for second approval.
3. **Closed adult beta (Increment C)** before the first public release, invite-only and shown under a neutral working title. Counsel should confirm this is not a "public launch" under the DoD-NM naming gate.
4. **Release-date rule:** if Dragonfly external review (EXT-14) or the red-team (EXT-13) is late, the first public release moves; review is never compressed and the D&N DoD is not split (S16, #DL85). Approve, or instruct an alternative.
5. **Should cut order (§11.2)** for capacity shortfalls.
6. **Recommended first civil cases (CSC-01):** Cobot near-miss; Quadruped public-safety procurement; One supervisor, many robots; Lost contact AUV; with "Unidentified drone over a public event" only after red-team.
7. **Early commitments ahead of their stage:** sign the concept 3D commission (AST-01) and book the Dragonfly external reviewers (EXT-14) in Stage 2, before the stages that consume them, because both sit on the critical path.
8. **Client actions now blocking Stage 2:** EXT-02 (legal entity), EXT-03 (target markets), EXT-04 (editorial lead and advisory board), EXT-05 (concept 3D funding), EXT-06 (Stage 0 budget lines) and commissioning EXT-01 (trade-mark clearance).
9. **Reference-device list (POL-17)**: approve the named devices used for all 3D budget measurements.
