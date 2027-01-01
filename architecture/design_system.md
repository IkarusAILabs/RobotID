# Design system: calm instruments for an evidence product

**Product:** RobotID (name adopted 2026-12-10, subject to trade-mark clearance; DL168): an evidence-led robotics intelligence platform by Ikarus AI Labs
**Document:** `architecture/design_system.md`
**Date:** 2026-12-10
**Status:** Stage 1 — approved 2026-12-10 (revision 2.5); revision 2.6 (2026-12-10): sign-up and privacy form patterns aligned with #DL162–#DL164; font-file licence check (#DL141) and endorsement lock-up entity confirmation (#DL143, EXT-02) pending; wording update (2027-01-01): product description and tagline (§2A)
**Owner:** Design-system lead
**Package:** `packages/ui` (tokens and components); consumed by `apps/web` and `packages/viewer3d`

**Related Stage 1 documents:** [architecture_overview.md](architecture_overview.md) · [adr/](adr/) · [database_design.md](database_design.md) · [user_journeys.md](user_journeys.md) · [screen_map.md](screen_map.md) · [product_backlog.md](product_backlog.md) · risk_register.md (internal) · binding conventions: [_conventions.md](_conventions.md)

**Authoritative inputs:** revised_product_brief.md (internal) (v2.4) · decision_log.md (internal) · information_architecture.md (internal) · dreams_and_nightmares_extension_spec.md (internal) · dreams_and_nightmares_framework.md (internal) · competency_and_progression_framework.md (internal) · concerns_register.md (internal) · technical_feasibility.md (internal) · project_dragonfly_case_study_design.md (internal)

> **How to read the tags.** **[BINDING]** restates a client instruction or an adopted decision (cited by DL ID) that this design system must implement. **[Proposal]** is a design-system recommendation open to review. Items that need a sign-off are collected in "Decisions requiring approval" at the end. Stage 1 contains no application code: the token and type snippets below are specifications for `packages/ui`, not shipped files.

---

## 0. Summary

The design system has one job: make **calibration visible**. Every surface should answer "how sure is anyone, and how do we know?" before it tries to impress. In practice that means:

1. **Labels are first-class components.** Maturity, evidence class, confidence, deployment status, classification tier, valence and fiction are each a dedicated component with text, an icon and a colour. Colour is never the only carrier (IA accessibility rule 7 (internal); DL18, DL26, DL76).
2. **Fiction looks different from fact.** Speculative concepts get their own frame (a plum hatched border, angular corners and a persistent banner). That frame is never used on real-robot evidence profiles, so a screenshot of a concept cannot pass for evidence (DL76, DL79).
3. **No alarm grammar.** There are no red/green valence codes, threat gauges, countdowns, reticles, HUD overlays, camouflage, stencil type or militaristic insignia (DNF B3; brief §11.3; DL26). Danger red is reserved for form errors and destructive staff actions only.
4. **2D is complete; 3D is an enhancement.** Every viewer control has a button and keyboard alternative (WCAG 2.5.7), every target is at least 24 × 24 CSS px (2.5.8), and every hotspot has an HTML twin (DL43).
5. **The name is a token.** "RobotID" was chosen on 2026-12-10 (DL168) but is still subject to trade-mark clearance (DL60), so the product name, wordmark and endorsement line are tokens and i18n variables. Renaming the product should be a configuration change plus asset swap, not a refactor.

WCAG 2.2 AA contrast ratios for the key colour pairs were **computed** with the WCAG 2.x relative-luminance formula, not estimated. Colour-vision-deficiency (CVD) separation for the data-viz palette was computed with Machado et al. (2009) simulation matrices at full severity (protan, deutan, tritan) and OKLab ΔE × 100. Section 3.10 describes the method.

---

## 1. Brand principles

### 1.1 Five principles

| # | Principle | What it means in the interface | Basis |
|---|---|---|---|
| P1 | **Calibration, not alarm** | Show certainty levels, dates and sources ahead of conclusions. Never dramatise. A rising count is captioned as research coverage, not threat. | Brief §1.2; Observatory framing rule (IA); Pew 50% vs 10% concern figure cited in the brief |
| P2 | **Show the working** | Every factual element can be expanded to its source, verbatim quote, evidence class and last-verified date within one interaction. | Brief §11.2 (1); IA journey 1 |
| P3 | **Fact and fiction never blur** | Real systems and speculative concepts use visibly different frames, palettes and labels. Fiction labels survive screenshots, share cards and print. | DL75, DL76, DL79; concern C50 |
| P4 | **Respect the adult learner** | Plain language, no mascots, no streaks, no loss messaging, no confetti. Progress is shown as criteria met, not as points. | DL08, DL14, DL35; competency anti-patterns |
| P5 | **Neutral on live debates** | Positions are attributed to the people who hold them. Military systems are described by human-authorisation structure and governance only, in text and 2D. | Brief §9 rule 5, §13; DL28 |

### 1.2 Personality

| RobotID is… | …and is not |
|---|---|
| Measured, like a lab notebook or a museum label | Breathless, like a product launch or a news ticker |
| Precise about uncertainty ("not publicly documented") | Vague ("unknown capabilities") or ominous ("what they're not telling you") |
| Curious and optimistic about learning | Optimistic about any particular robot |
| Serious about harm, without spectacle | Sensational, gory or conspiratorial |
| A civic, scientific instrument | A command centre, a war room or a game HUD |

### 1.3 Visual references and anti-references

- **Look to:** scientific journal figures; museum object labels; public-health dashboards that show denominators; engineering datasheets; observatory and field-station aesthetics (quiet surfaces, precise annotation).
- **Avoid:** military command-centre UI; camouflage and olive-drab palettes; stencil and "tactical" type; crests, chevrons and rank insignia; radar sweeps; crosshairs and reticles; red-alert banners; glitch effects; "cyber" neon on black; countdown clocks.

---

## 2. Voice and tone

### 2.1 Voice (constant)

Plain, exact, calm, sourced and adult. Short sentences. Active voice. UK English by default (see §8 on internationalisation). Each claim says who says so and when.

### 2.2 Tone (varies by context)

| Context | Tone | Example |
|---|---|---|
| Evidence profile | Neutral, documentary | "Waymo reports operating without a safety driver in Phoenix [MD], last verified 2026-11-02." |
| Uncertainty | Candid, not apologetic | "Height is not publicly documented. This does not mean it is unknown to the manufacturer." |
| Dreams | Warm but conditional | "This could shorten search times in collapsed buildings, if battery life improves and teams trust the sensor data." |
| Nightmares | Sober, consequence-focused, always with responses | "Misuse at this level would be a privacy harm. Regulators, venue operators and manufacturers each have tools to prevent it (below)." |
| Case studies | Respectful, role-based | "You are the council's procurement lead. Some information is missing; you can ask for it." |
| Feedback and rubric | Informational, never judgemental | "Your recommendation named a safeguard but not who applies it. Naming the owner makes it actionable." |
| Errors and empty states | Helpful, brief, not cute | "We couldn't load the 3D model. The 2D view and all facts are below." |
| Studio (staff) | Precise, procedural | "Blocked: element 'wing hinge' has no classification tier." |

### 2.3 Do and don't

| Do | Don't |
|---|---|
| "Demonstrated in a lab (2019) [RD]" | "Proven technology" |
| "Claimed by the manufacturer [MD]; not independently verified" | "Can do X" (unqualified) |
| "Autonomy: not established" | "Autonomy: unknown" or a guessed level |
| "Teleoperation reported" | "Fake" or "staged" |
| "Allegation, disputed" | Stating allegations as fact |
| "Level 3 · Safety Specialist. Levels reflect learning on RobotID, not a professional qualification." | "Certified Safety Specialist" |
| "Robots tracked: 214 of an estimated 600+ notable systems (coverage 36%, snapshot 2026-12-01)" | "214 robots and counting" |
| "One possible future, not a prediction." | "The future is coming" / "Are you ready?" |
| "Human Safeguards" | "Defences", "Countermeasures" |
| "Check what you know" | "Test your defences" |
| "You're ready for the Autonomy lens" | "Unlocked! New power acquired!" |

### 2.4 Neutral language for military and security systems [BINDING: brief §13; DL28]

| Use | Avoid |
|---|---|
| "military system", "defence programme", "security robot" | "weapon platform", "killer robot" (except when quoting a named campaign, in quotation marks, with attribution: DNF B3) |
| "operator authorises engagements" (human-authorisation structure) | Any description of payloads, targeting, engagement sequences, countermeasures or vulnerabilities |
| "research concluded" (e.g. DARPA OFFSET) | "classified", "secret", "black programme" |
| "States' positions differ; see the sources" | Editorialising for or against a position |
| "policy-level entry" notice | Combat imagery, insignia, deployment maps |

Military entries carry the `policy_level_only` notice component (§5.4) and never receive points, badges or celebratory UI (brief §13 rule 4).

### 2.5 No fear framing [BINDING: DNF B1–B3, B6; DL26]

- No countdowns, "threat levels", alarm colours, sirens, flashing or shaking UI.
- No "doom" headlines. Headlines state the scenario and its horizon: "Insect-scale robots and privacy at public events: a 2040 scenario".
- Every Nightmare surface sits beside its mitigations box with named actors. The design system enforces this structurally: `NightmarePanel` has a required `mitigations` slot (§5.12).
- No points, streaks or achievement toasts on reading Nightmare content.
- No "Are you safe?" or second-person threat address.

### 2.6 Dreams & Nightmares: engaging without sensationalism [BINDING: DL64, DL68; concern C53]

The client wants the module visually engaging, "a speculative robotics universe". The design system meets that ambition through **craft, not menace**:

| Engaging through… | …and never through |
|---|---|
| Rich, well-lit concept illustration with visible design intent (materials, joints, mechanisms) | Darkness, red glow, smoke, sparks or "menacing" poses |
| Interactive 3D, configuration animations, annotated cut-aways | Flight paths, pursuit, swarms converging, targeting overlays |
| A **dawn / dusk** metaphor for Dream / Nightmare: warm morning light and cool evening light over the same object | Red/green, good/evil or heaven/hell coding |
| The **same model** in every perspective (DL78; extension spec §7.2) | A "dark variant" of the device in the Nightmare view |
| Scientific explanation panels that show why the gap between real and imagined is physical | Invented performance numbers (range, endurance, speed) |
| Typography and layout with an editorial "field-journal" feel | Horror or thriller tropes (glitch type, blood-red, jump cuts) |
| Consequence-and-response storytelling: who is affected, who acts | Depicting harm being carried out |

The D&N module **tagline** "A speculative robotics universe by Ikarus AI Labs" (DL64) appears in the D&N hub header and the concept fiction banner. It is a module tagline, not the product tagline (§2A.1).

---

## 2A. Interim identity: the name is a token

### 2A.1 Rules [BINDING: DL02, DL56–DL60]

- The product name is **RobotID** (chosen by the client 2026-12-10, DL168; it replaces the former provisional name DEFENDER). It is **subject to trade-mark clearance**, so no logo mark, crest or symbol is designed or commissioned until counsel clears it (DL56, DL60, DL168).
- The interim wordmark is **typeset**, not drawn: the text "RobotID", set exactly in that case (capital R, capital I, capital D; one word, no space or hyphen) in the display face at weight 650, letter-spacing +0.04em. It looks deliberate and costs nothing to replace. No logo until clearance.
- The **product tagline** is "Discover robotics solutions. Understand their evidence." (owner decision, 2027-01-01). It replaces the "no product slogan" rule of DL02 and the Revision 2.8 line "Know the robots. Be ready." (#DL173), which is now the Readiness Academy's own line and is used only there. Like the name, the tagline is subject to trade-mark clearance.
- The tagline states the direction, so text near it must not suggest that the marketplace is open while it is switched off ([ADR-018](adr/ADR-018-marketplace-scope-and-switch.md)), or that RobotID tests, certifies or recommends robots.
- "Understand. Anticipate. Defend." and "Interactive Robotics & Defense Academy" are withdrawn and must not appear in any asset.
- "Ikarus AI Labs" is used only as an **endorsement line**: "an Ikarus AI Labs initiative" (DL57). "IKARUS" never appears alone as a mark.

### 2A.2 Brand tokens [Proposal]

```ts
// packages/ui/src/tokens/brand.ts (specification)
export const brand = {
  productName: 'RobotID',             // chosen 2026-12-10 (DL168), subject to clearance (DL60); single source of truth
  productNameStatus: 'pending-clearance', // 'provisional' | 'pending-clearance' | 'cleared'
  productNameMeaning: 'knowing the identity of robots: what each robot is, what it can verifiably do, and what is claimed about it',
  productDescriptor: 'an evidence-led robotics intelligence platform',
  tagline: 'Discover robotics solutions. Understand their evidence.', // 2027-01-01, subject to clearance
  summary: 'shows what robots can do, how far they have been deployed and what evidence supports each claim. Every claim is sourced, dated and checked by a second editor.', // follows the name in search and sharing descriptions; only what the site does today
  purpose: 'to make robotics solutions easier to find, understand, compare and evaluate',
  academyTagline: 'Know the robots. Be ready.', // Readiness Academy only
  endorsement: 'an Ikarus AI Labs initiative', // DL57
  endorserName: 'Ikarus AI Labs',
  dnModuleName: 'Dreams & Nightmares',         // DL25: kept exactly; title case, not capitals (owner decision 2026-12-20)
  dnModuleAlias: 'Future Robotics',            // DL87: alias only, redirects
  dnTagline: 'A speculative robotics universe by Ikarus AI Labs', // DL64
  wordmark: { kind: 'typeset', family: 'display', weight: 650, tracking: '0.04em', case: 'as-set' }, // renders "RobotID", never "ROBOTID"
} as const;
```

Copy never hard-codes the product name. It interpolates it through ICU MessageFormat, e.g. `"{productName} is not affiliated with or endorsed by {manufacturer}."`. A lint rule (`no-literal-product-name`) fails CI if the literal string "RobotID" appears in `apps/web` or `packages/ui` outside `brand.ts`, test fixtures and the i18n catalogue's brand namespace, and fails CI if the former provisional name "DEFENDER" appears anywhere in UI copy, the i18n catalogue or rendered assets. Open Graph images, share cards, PWA manifest (`name`, `short_name`), email templates and `<title>` templates read the same token. The rename checklist (§2A.4) lists every surface.

### 2A.3 Endorsement lock-up rules [Proposal]

| Rule | Specification |
|---|---|
| Composition | Product wordmark first. Endorsement line second, either below (stacked lock-up) or to the right after a 1px vertical rule (horizontal lock-up). |
| Scale | Endorsement cap-height is 40–50% of the wordmark cap-height; never below 12px rendered. |
| Colour | Endorsement in `text.secondary`; wordmark in `text.primary` or `brand.ink`. Never the reverse. |
| Clear space | At least the wordmark cap-height on all sides of the lock-up. |
| Wording | Exactly "an Ikarus AI Labs initiative" (lower-case "an"). No "by IKARUS", no "Powered by". |
| Where it appears | App shell footer; About page; sign-up screen; Open Graph default card; PWA splash. Not in the top navigation bar on mobile (space). |
| Where it does not appear | On or adjacent to speculative concept imagery or 3D canvases in a way that implies Ikarus AI Labs builds or sells the device (extension spec §5, Marketing row; ASA/CAP). The D&N tagline "…by Ikarus AI Labs" is the only Ikarus reference inside concept views, and it sits in the fiction banner beside "SPECULATIVE CONCEPT — FICTIONAL". |
| Misuse | Never redraw, outline, animate, add a symbol, or place on busy imagery without a solid plate. |

```mermaid
flowchart LR
  subgraph Stacked
    W1["RobotID  (typeset wordmark, display 650, as set)"] --- E1["an Ikarus AI Labs initiative  (text.secondary, 40–50% cap height)"]
  end
  subgraph Horizontal
    W2["RobotID"] --- R["│ 1px rule"] --- E2["an Ikarus AI Labs initiative"]
  end
```

### 2A.4 Rename checklist [Proposal]

The checklist was written so that adopting a final name is cheap. The switch from the former provisional name DEFENDER to "RobotID" (DL168) touches only these places, and so would any later change if counsel does not clear "RobotID" (DL56, DL60):

1. `brand.ts` tokens (`productName`, `productNameStatus`, wordmark settings).
2. The i18n brand namespace (`brand.productName`, plus any grammatical variants per locale, e.g. possessive forms).
3. Generated assets, re-rendered from templates: Open Graph and share cards, PWA icons and manifest (`name`, `short_name`), favicons, email templates, print headers.
4. Domain and metadata configuration (`metadataBase`, canonical URLs), handled outside the design system.
5. Visual regression baselines (re-approved).

Nothing in component code changes. If a logo mark is commissioned after clearance, it is added as `brand.logo` without altering the lock-up rules in §2A.3.

---

## 3. Design tokens

### 3.1 Token architecture

Three tiers, published from one source (`packages/ui/tokens/*.json`, W3C Design Tokens Community Group format) and compiled to CSS custom properties, a Tailwind theme preset and a TypeScript map (§9).

| Tier | Example | Who may use it |
|---|---|---|
| **Primitive** (raw palette and scales) | `color.plum.700 = #6E2A6E` | Token files only |
| **Semantic** (role) | `color.fiction.banner.bg → {color.plum.700}` | Components and app code |
| **Component** (rare overrides) | `viewer.frame.concept.border → {color.fiction.border}` | The component that owns it |

Application code uses semantic tokens only. A lint rule blocks primitive colour classes (e.g. `bg-plum-700`) outside `packages/ui`.

### 3.2 Colour primitives

Cool neutrals carry most of the interface. One calibration blue is the interactive accent. Every other hue has a single semantic job.

| Ramp | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **neutral** | `#F7F8FA` | `#EEF1F4` | `#D9DDE4` | `#C9CFD8` | `#8A93A3` | `#7C8597` | `#5F6778` | `#4A5263` | `#2B3240` | `#161B24` | `#0F131A` |
| **blue** (calibration, interactive) | `#E6EEFA` | `#D6E5F6` | `#9DC0F2` | `#7FB0EE` | `#5281E0` | — | `#1F5AA0` | `#1D4F94` | `#184781` | `#14263F` | — |
| **teal** (Existing / real foundation) | `#E3F3F1` | — | `#7FD6CC` | `#2FB8A6` | — | — | `#0E7C72` | `#0B5F59` | — | `#0F2E2C` | — |
| **amber** (Dream / dawn) | `#FBF0DC` | `#FBF3E6` | `#F2C77A` | `#D49A3A` | — | `#A86A00` | `#8A5300` | `#7A4A00` | — | `#33260F` | — |
| **indigo** (Nightmare / dusk) | `#E9EBF8` | — | `#AEB6F0` | — | — | — | — | `#343F86` | `#2E3350` | `#232842` | `#1D2140` |
| **plum** (fiction / speculative concept) | `#F6E9F5` | — | `#E3A6E0` | — | `#B66BB3` | — | `#8F3F8F` | `#6E2A6E` | `#3A1F3A` | `#2E1A2E` | — |
| **violet** (data-viz only) | — | — | — | `#D2A6F2` | — | `#7A5AC8` | — | — | — | — | — |
| **system red** (form errors, destructive staff actions only) | `#FBEAEB` | — | `#FF8A8F` | — | — | — | — | `#A3242E` | — | — | — |
| **system green** (success confirmations only) | `#E7F4EC` | — | `#6FCF8F` | — | — | — | — | `#1E6B3A` | — | — | — |

Data-viz-only slots (navy `#1F4E8C` / `#5281E0`, ochre `#A86A00` / `#D49A3A`, teal, violet) are listed in §3.10. Gaps (—) are steps not needed in the MVP. They can be filled later without changing semantic tokens.

**Hue rules [Proposal].**
- **Red** never encodes content: not valence, not risk, not status, not "Nightmare". It appears only for form validation errors, failed system operations and destructive Studio actions (e.g. "Reject and archive"), always with an icon and text.
- **Green** never encodes "good robot", "safe" or "Dream". It appears only for system success confirmations ("Saved"), always with an icon and text.
- **Plum** is reserved for fiction. It never appears on real-robot evidence profiles, the Observatory, or Compare.
- **Amber and indigo** are reserved for valence (Dream / Nightmare). They are not used for warnings.
- Warnings in the UI (e.g. "Due for re-verification") use neutral ink plus an icon, not yellow. They are informational, not alarming.

### 3.3 Semantic colour tokens: surfaces, text, borders, interaction

| Token | Light | Dark | Notes |
|---|---|---|---|
| `bg.canvas` | `#F7F8FA` | `#0F131A` | Page background |
| `bg.surface` | `#FFFFFF` | `#161B24` | Cards, panels |
| `bg.raised` | `#FFFFFF` + elevation | `#1E2430` | Popovers, sheets (dark uses lighter surface instead of shadow) |
| `bg.sunken` | `#EEF1F4` | `#0F131A` | Wells, code, table stripes |
| `text.primary` | `#161B24` | `#E8ECF2` | Body and headings |
| `text.secondary` | `#4A5263` | `#B4BCC9` | Supporting text, endorsement line |
| `text.muted` | `#5F6778` | `#9AA3B2` | Meta (dates, counts); still ≥ 4.5:1 |
| `text.onAccent` | `#FFFFFF` | `#0F131A` | Text on filled primary buttons |
| `border.subtle` | `#C9CFD8` | `#2B3240` | Decorative dividers (not relied on to identify controls) |
| `border.control` | `#7C8597` | `#6B7486` | Input, checkbox and toggle outlines (≥ 3:1, SC 1.4.11) |
| `accent.default` | `#1F5AA0` | `#7FB0EE` | Links, primary buttons, selected state |
| `accent.hover` | `#184781` | `#9DC0F2` | |
| `accent.subtle` | `#E6EEFA` | `#14263F` | Selected rows, active nav background |
| `focus.ring` | `#1F5AA0` | `#7FB0EE` | 2px ring + 2px offset in `bg.surface` colour |
| `system.error.fg` / `.bg` | `#A3242E` / `#FBEAEB` | `#FF8A8F` / `#2A1618` | Forms and failures only |
| `system.success.fg` / `.bg` | `#1E6B3A` / `#E7F4EC` | `#6FCF8F` / `#14261B` | Confirmations only |
| `system.info.fg` | `#1D4F94` | `#9DC0F2` | Neutral notices |

### 3.4 Computed contrast ratios: key pairs (WCAG 2.2 AA)

AA requires **4.5:1** for normal text, **3:1** for large text (≥ 24px, or ≥ 18.66px bold) and **3:1** for non-text UI components and meaningful graphics (SC 1.4.3, 1.4.11). All ratios below were computed.

| Pair (foreground on background) | Light ratio | Dark pair | Dark ratio | Use | Result |
|---|---|---|---|---|---|
| `text.primary` on `bg.surface` | `#161B24`/`#FFFFFF` **17.26** | `#E8ECF2`/`#161B24` | **14.56** | Body | AAA |
| `text.primary` on `bg.canvas` | `#161B24`/`#F7F8FA` **16.25** | `#E8ECF2`/`#0F131A` | **15.70** | Body | AAA |
| `text.secondary` on `bg.surface` | `#4A5263`/`#FFFFFF` **7.84** | `#B4BCC9`/`#161B24` | **9.02** | Secondary | AAA |
| `text.secondary` on `bg.canvas` | `#4A5263`/`#F7F8FA` **7.38** | — | — | Secondary | AAA |
| `text.muted` on `bg.surface` | `#5F6778`/`#FFFFFF` **5.68** | `#9AA3B2`/`#161B24` | **6.79** | Meta | AA |
| `text.muted` on `bg.sunken` | `#5F6778`/`#EEF1F4` **5.01** | `#9AA3B2`/`#1E2430` | **6.11** | Meta in wells | AA |
| `accent.default` (link) on `bg.surface` | `#1F5AA0`/`#FFFFFF` **6.93** | `#7FB0EE`/`#161B24` | **7.68** | Links | AA |
| `accent.default` on `bg.sunken` | `#1F5AA0`/`#EEF1F4` **6.12** | `#7FB0EE`/`#1E2430` | **6.92** | Links in wells | AA |
| `accent.default` on `accent.subtle` | `#1F5AA0`/`#E6EEFA` **5.94** | — | — | Active nav item | AA |
| `text.onAccent` on primary button | `#FFFFFF`/`#1F5AA0` **6.93** | `#0F131A`/`#7FB0EE` | **8.28** | Button label | AA |
| Primary button hover | `#FFFFFF`/`#184781` **9.30** | — | — | | AAA |
| `border.control` on `bg.surface` | `#7C8597`/`#FFFFFF` **3.71** | `#6B7486`/`#161B24` | **3.67** | Input outline | AA (non-text) |
| `focus.ring` on `bg.surface` | `#1F5AA0`/`#FFFFFF` **6.93** | `#7FB0EE`/`#161B24` | **7.68** | Focus indicator | AA (non-text) |
| `system.error.fg` on `bg.surface` | `#A3242E`/`#FFFFFF` **7.37** | `#FF8A8F`/`#161B24` | **7.63** | Error text | AA |
| `system.success.fg` on `bg.surface` | `#1E6B3A`/`#FFFFFF` **6.52** | `#6FCF8F`/`#161B24` | **9.04** | Success text | AA |
| `border.subtle` on `bg.surface` | `#C9CFD8`/`#FFFFFF` **1.57** | — | — | Decorative only | Not used to identify anything |

### 3.5 Semantic label tokens and their contrast

Each label component has a foreground, a tinted background, an optional border style and a **glyph**. The glyph and the text label carry the meaning; colour reinforces it. All foreground/background pairs pass AA for 12px+ text.

#### 3.5.1 Maturity labels: Existing / Emerging / Speculative [BINDING: brief §8; DL19]

| Token | Glyph | Light fg/bg | Ratio | Dark fg/bg | Ratio | Border |
|---|---|---|---|---|---|---|
| `maturity.existing` | ● filled circle | `#0B5F59` / `#E3F3F1` | **6.57** | `#7FD6CC` / `#0F2E2C` | **8.56** | solid |
| `maturity.emerging` | ◐ half-filled circle | `#1D4F94` / `#E6EEFA` | **6.92** | `#9DC0F2` / `#14263F` | **8.16** | solid |
| `maturity.speculative` | ◌ dashed-outline circle | `#4A5263` / `#F0F1F4` | **6.94** | `#C3CAD5` / `#232936` | **8.83** | **dashed** |

Variant "Existing, discontinued" adds a ⊘ glyph and the text "discontinued". It is not greyed out, because discontinued systems still matter.

#### 3.5.2 Evidence classes and confidence [BINDING: brief §7 A2; DL18]

Evidence classes are **not** a traffic light. They share one neutral chip style (`#2B3240` on `#EEF1F4`, **11.34**; dark `#D0D6DF` on `#232936`, **9.96**) and differ by **code, glyph and fill pattern**:

| Class | Code | Glyph | Fill pattern of the glyph |
|---|---|---|---|
| Independently verified | IV | ✓ in a filled square | solid |
| Manufacturer documented | MD | document icon | solid |
| Research demonstrated | RD | flask icon | solid |
| Publicly reported | PR | newspaper icon | outline |
| Unverified claim | UC | ? in a dashed square | dashed outline; chip text always reads "Unverified" |

Confidence band: three-segment bar glyph (▮▮▮ High, ▮▮▯ Medium, ▮▯▯ Low) in `text.secondary`, always with the word. Low-confidence claims show only with the "Unverified" label (brief §11.2 (2)).

#### 3.5.3 Deployment status [BINDING: brief §7 A3; IA taxonomy]

Status chips are neutral (same as evidence chips) with a **status glyph**. Their colour comes only from the Observatory column they roll up to, and only inside the Observatory status board (§3.10):

| Status | Glyph | Observatory column |
|---|---|---|
| Concept | lightbulb-outline | (Speculative; not on board) |
| Research / Research concluded | flask / flask-check | Research |
| Prototype / Testing / Pilot | wrench / gauge-outline / map-pin | Experimental |
| Commercially available | tag | Commercial |
| Operational | activity | Operational |
| Discontinued | ⊘ | (shown with "Existing, discontinued") |
| Status unclear | ? | (shown with conflict link) |
| Target (forward-looking) | arrow-right-dashed | Never shown as a status; labelled "Target" |

#### 3.5.4 Content classification tiers for concepts [BINDING: DL77; extension spec §4]

Tiers reuse the maturity hues so one vocabulary runs through the product, and add **fiction plum** for invented elements.

| Tier | Code | Chip text | Glyph | Light fg/bg | Ratio | Dark fg/bg | Ratio | Border |
|---|---|---|---|---|---|---|---|---|
| Real technology foundation | RTF | "Real foundation" | ■ filled square | `#0B5F59`/`#E3F3F1` | **6.57** | `#7FD6CC`/`#0F2E2C` | **8.56** | solid |
| Research-demonstrated capability | RDC | "Research-demonstrated" | ◆ filled diamond | `#1D4F94`/`#E6EEFA` | **6.92** | `#9DC0F2`/`#14263F` | **8.16** | solid |
| Emerging development | ED | "Emerging" | ▲ filled triangle | `#1D4F94`/`#E6EEFA` | **6.92** | `#9DC0F2`/`#14263F` | **8.16** | solid, 2px left bar |
| Hypothetical extrapolation | HE | "Hypothetical" | ◇ outline diamond | `#4A5263`/`#F0F1F4` | **6.94** | `#C3CAD5`/`#232936` | **8.83** | dashed |
| Fictional element | FIC | "Fictional" | ✎ pen nib | `#6E2A6E`/`#F6E9F5` | **8.06** | `#E3A6E0`/`#2E1A2E` | **8.28** | hatched (45° plum lines) |

RDC and ED share a hue because both map to Emerging. They are told apart by glyph and text. The HE chip always carries a "Projected from: …" line (extension spec §4 rule 5).

#### 3.5.5 Valence: Dream / Nightmare / Mixed [BINDING: DL23, DL26; IA "Dream and Nightmare are not coded red and green"]

| Token | Metaphor | Glyph | Light fg/bg | Ratio | Dark fg/bg | Ratio |
|---|---|---|---|---|---|---|
| `valence.dream` | Dawn | sunrise (half sun over horizon line) | `#7A4A00`/`#FBF0DC` | **6.63** | `#F2C77A`/`#33260F` | **9.28** |
| `valence.nightmare` | Dusk | crescent over horizon line | `#343F86`/`#E9EBF8` | **8.04** | `#AEB6F0`/`#1D2140` | **8.00** |
| `valence.mixed` | Twilight | split disc (half sun, half crescent) | `#3D4453`/`#EEF0F3` | **8.55** | `#D0D5DE`/`#262B35` | **9.64** |

Valence **never relies on colour alone**: the chip always shows the word ("Dream", "Nightmare", "Mixed") and the glyph. The glyphs differ in silhouette, so they survive greyscale, forced-colours mode and print. Amber vs indigo also differ strongly in lightness, so they stay distinct for all CVD types.

Perspective tabs (DREAM · NIGHTMARE · DUAL-USE) on concept profiles use the same glyphs; DUAL-USE uses the split disc with a fork glyph (one stem, two branches).

#### 3.5.6 Fiction / speculative-concept frame [BINDING: DL76; extension spec §5]

A deliberately **distinct visual treatment** so that a concept can never be mistaken for an evidence profile:

| Token | Light | Dark | Ratio |
|---|---|---|---|
| `fiction.banner.bg` / `.fg` | `#6E2A6E` / `#FFFFFF` | `#3A1F3A` / `#E8ECF2` | **9.46** / **12.33** |
| `fiction.border` (hatched frame) | `#8F3F8F` on `#FFFFFF` | `#B66BB3` on `#161B24` | **6.41** / **4.72** (≥ 3:1 non-text) |
| `fiction.surface` (concept page tint) | `#F6E9F5` (text `#161B24`, **14.71**) | `#2E1A2E` | |
| `fiction.chip` | `#6E2A6E` / `#F6E9F5` | `#E3A6E0` / `#2E1A2E` | **8.06** / **8.28** |

**Frame specification.**
- 4px border drawn as a repeating 45° hatch (2px plum line, 2px gap), applied with `border-image` or an SVG mask. It must also render in forced-colours mode (fallback: 3px dashed `CanvasText` border plus the banner text).
- Corners use `radius.none` (square), while real profiles use `radius.lg`. The silhouette differs as well as the colour.
- A notched corner tab at top-left carries "SPECULATIVE CONCEPT — FICTIONAL".
- Header pattern: a faint plum dot-grid (5% opacity) behind the concept header. It is decorative, `aria-hidden`, and never used on real profiles.
- The frame wraps the concept header, the 3D viewer and every concept image. It is also burned into share cards and Open Graph images (§5.15).

#### 3.5.7 Other semantic tokens

| Token | Use | Treatment |
|---|---|---|
| `policy.levelOnly` | Military and security entries ("policy-level entry") | Neutral notice with a document-scale icon, `text.secondary` on `bg.sunken` (5.01+). No camouflage, no red |
| `flag.teleoperationReported` | Autonomy chip flag | Outline chip, eye-off-hand glyph, text "Teleoperation reported" |
| `flag.contested` / `flag.editorialInference` / `flag.demoOnly` | Autonomy flags | Outline chips with glyph and text |
| `reverify.due` | "Due for re-verification" | Neutral chip, clock-rotate glyph. Never yellow or red |
| `realWorldReference` | Real photo shown inside a concept view | Neutral 2px solid border and "Real-world reference photo" caption, separated from the plum frame (extension spec §5) |
| `achievement.core` / `achievement.special` | Badge medallions | See §5.22 |

### 3.6 Typography

**Typefaces [Proposal; licence check required].**

| Role | Family | Licence | Why |
|---|---|---|---|
| UI and body | **Inter** (variable, opsz) | SIL OFL 1.1 | High legibility at small sizes, tabular figures, wide Latin/Greek/Cyrillic coverage |
| Display and wordmark | **Inter Display** (or Inter at opsz 32) | SIL OFL 1.1 | One family keeps the identity quiet and replaceable |
| Codes, dates, evidence tags, quotes' metadata | **IBM Plex Mono** | SIL OFL 1.1 | Distinguishes machine-like codes (IV, TRL 5–7, 2026-12-10) from prose |
| Fallback and scripts not covered | **Noto Sans** family | SIL OFL 1.1 | i18n readiness (§8) |

All fonts are **self-hosted** through `next/font/local`, with no third-party font CDN (consistent with self-hosted decoders and no third-party requests: technical_feasibility.md (internal)). Stencil, slab "military" and condensed "tactical" faces are prohibited.

**Type scale** (base 16px, ratio ≈ 1.2; rem-based; fluid sizes from `md` upward via `clamp`):

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `text.display` | clamp(2.25rem, 1.6rem + 2vw, 2.75rem) / 1.15 | 650 | Home hero, D&N hub title |
| `text.h1` | clamp(1.875rem, 1.5rem + 1vw, 2.25rem) / 1.2 | 650 | Page titles (robot name, concept code name) |
| `text.h2` | 1.5rem / 1.3 | 600 | Section titles (attribute groups) |
| `text.h3` | 1.25rem / 1.4 | 600 | Panel titles |
| `text.h4` | 1.125rem / 1.45 | 600 | Card titles |
| `text.lead` | 1.125rem / 1.6 | 400 | Plain-language summaries |
| `text.body` | 1rem / 1.6 | 400 | Body (minimum for running text) |
| `text.small` | 0.875rem / 1.5 | 400 | Captions, table cells, helper text |
| `text.label` | 0.8125rem / 1.25 | 550, +0.01em | Chips, tabs, buttons (sm) |
| `text.micro` | 0.75rem / 1.33 | 500 | Chip codes, stamp metadata only; never body text |
| `text.mono.sm` | 0.8125rem / 1.4 | 450 | Evidence codes, dates, TRL bands |
| `text.quote` | 1rem / 1.6 | 400 italic | Verbatim source quotes (with left rule) |

Rules: line length 60–75 characters for prose (`max-w-prose` ≈ 68ch); dates in ISO `YYYY-MM-DD` in stamps, localised long form in prose; tabular figures (`font-variant-numeric: tabular-nums`) in tables, stamps and Observatory numbers; uppercase only for the fiction banner, wordmark and label codes, never for paragraphs. Text must reflow and remain usable at 200% zoom and with WCAG 1.4.12 text-spacing overrides.

### 3.7 Spacing, layout, radii, elevation, z-index

**Spacing** (4px base): `0, 0.5=2px, 1=4px, 2=8px, 3=12px, 4=16px, 5=20px, 6=24px, 8=32px, 10=40px, 12=48px, 16=64px, 20=80px, 24=96px` (Tailwind defaults are kept, so these map one-to-one).

**Layout.** Breakpoints follow the Tailwind defaults (`sm 640`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1536`). Content max width is 1200px for app pages and 720px for reading pages. Grid: 4 columns (mobile), 8 (tablet), 12 (desktop); gutters 16 / 24 / 32px.

**Radii.**

| Token | Value | Use |
|---|---|---|
| `radius.none` | 0 | **Speculative-concept frame and fiction banner only** (deliberate contrast) |
| `radius.sm` | 4px | Chips with codes, maturity badge, inputs |
| `radius.md` | 8px | Buttons, cards (compact) |
| `radius.lg` | 12px | Cards, panels, real-robot viewer frame |
| `radius.xl` | 16px | Sheets and dialogs |
| `radius.full` | 9999px | Toggles, avatar-less initials (Studio only), medallions |

**Elevation.** Light theme uses soft neutral shadows; dark theme uses lighter surfaces (`bg.raised`) plus a 1px `border.subtle`, because shadows disappear on dark backgrounds.

| Token | Light | Dark |
|---|---|---|
| `elevation.0` | none | none |
| `elevation.1` (cards) | `0 1px 2px rgba(22,27,36,.06), 0 1px 1px rgba(22,27,36,.04)` | `bg.surface` + border |
| `elevation.2` (popovers, sticky headers) | `0 4px 12px rgba(22,27,36,.08)` | `bg.raised` + border |
| `elevation.3` (sheets, drawers) | `0 12px 32px rgba(22,27,36,.12)` | `bg.raised` + border + scrim |
| `elevation.4` (dialogs) | `0 24px 48px rgba(22,27,36,.16)` | as above |

**z-index:** `base 0`, `sticky 10` (fiction banner, section nav), `viewerOverlay 20`, `header 30`, `drawer 40`, `popover 50`, `dialog 60`, `toast 70`, `skipLink 80`.

### 3.8 Motion tokens and reduced motion [BINDING: DL43 incl. SC 2.3.3; IA accessibility rule 4]

| Token | Value | Use |
|---|---|---|
| `duration.instant` | 0ms | State swaps |
| `duration.fast` | 120ms | Hover, press, chip expand |
| `duration.base` | 200ms | Panels, tabs, accordions |
| `duration.slow` | 320ms | Drawers, sheets, view switch crossfade |
| `duration.camera` | 480ms | 3D camera preset tween |
| `duration.config` | authored per animation (cap 6s per segment) | Configuration animations (e.g. CHRYSALIS capsule → walker) |
| `easing.standard` | `cubic-bezier(0.2, 0, 0, 1)` | Most transitions |
| `easing.enter` | `cubic-bezier(0, 0, 0, 1)` | Elements entering |
| `easing.exit` | `cubic-bezier(0.3, 0, 1, 1)` | Elements leaving |
| `easing.linear` | `linear` | Scrubbing, progress |

**Reduced-motion variants** apply when `prefers-reduced-motion: reduce` is set **or** the in-app setting "Reduce motion" is on. The user setting overrides the OS both ways (IA rule 4).

| Motion | Default | Reduced |
|---|---|---|
| UI transitions | as tokens | Opacity crossfade ≤ 120ms, or none; no translate/scale |
| Page and view switch | 200–320ms crossfade + 8px slide | Instant swap; focus moved and change announced |
| 3D camera preset change | 480ms tween | Cut (instant) |
| 3D auto-rotate, idle animation, fly-through | Off by default everywhere [Proposal] | Off, and cannot be enabled |
| Configuration animation | Plays on request, with controls | **Keyframe stepper**: still images of each named configuration with text, plus "Next / Previous" buttons |
| Illustrative locomotion / wing-beat | Plays on request | Single representative pose plus text description |
| Sensor-field visualisation | Gentle 2s fade-in loop | Static envelope |
| SWARM coordination | Plays on request | Three static keyframes (formation, coverage, hand-off) with text |
| Achievement award | 200ms fade + scale 0.96→1 | Fade only |
| Skeleton loaders | Shimmer | Static placeholder |

No motion flashes more than three times per second (SC 2.3.1). No parallax. No auto-playing video. Anything that moves for more than 5 seconds has pause, stop or hide (SC 2.2.2).

```ts
// packages/ui/src/tokens/motion.ts (specification)
export const motion = {
  duration: { instant: 0, fast: 120, base: 200, slow: 320, camera: 480 },
  easing: {
    standard: [0.2, 0, 0, 1], enter: [0, 0, 0, 1], exit: [0.3, 0, 1, 1],
  },
  reduced: { maxDuration: 120, allowTransform: false, cameraTween: false, autoRotate: false },
} as const;
// useReducedMotion(): OS media query OR user_profiles.settings.reduce_motion (user setting wins)
```

### 3.9 Iconography

- **Library [Proposal]:** Lucide (ISC licence), outline style, 1.5px stroke on a 24px grid, rendered at 16 / 20 / 24px. Custom glyphs (maturity, tiers, valence, evidence, confidence) are drawn on the same grid and shipped as a local SVG sprite in `packages/ui/icons`.
- **Every icon that carries meaning has a text label** (visible, or `aria-label` for icon-only buttons with a tooltip). Decorative icons are `aria-hidden="true"`.
- **Icon-only buttons** have a 24 × 24px minimum hit area (44 × 44px recommended on touch).

**Prohibited icons and motifs** (CI lint list on icon names, plus design review): crosshair, target, scope/reticle, radar sweep, skull, bomb, explosion, flame used for danger, siren, biohazard, radiation, "alert-octagon" for content, sword, shield-with-sword, military chevrons and stripes, stars-and-bars insignia, camouflage patterns, drone-with-payload, handcuffs, gun or any weapon.

**Use with care:** shield. It reads as "security product" next to a product wordmark, and the former provisional name DEFENDER made that worse. Use **life-buoy** or **hands-holding** for Human Safeguards, and **lock** only for privacy settings.

**Preferred metaphors:** magnifier (evidence), calendar-check (last verified), quote marks (verbatim quotes), flask (research), compass (learning paths), sunrise/crescent (valence), pen nib (fiction), branching path (decisions), scale (balanced reasoning).

### 3.10 Data-viz palette for the Observatory and Connections

**Method.** Contrast uses WCAG relative luminance. CVD separation uses Machado et al. (2009) matrices at severity 1.0 for protanopia, deuteranopia and tritanopia, then OKLab ΔE × 100. The targets were **≥ 8 CVD ΔE** for every pair, **≥ 15 normal-vision ΔE** and **≥ 3:1** contrast against the chart surface (SC 1.4.11). A scripted search over candidate hues found the slots below. The validator script lives in `packages/ui/scripts/validate-palette` [Proposal] and runs in CI whenever the token file changes.

**Categorical palette: 4 slots, fixed order, never cycled.** Both MVP use cases need at most four categories: Observatory status columns (Research, Experimental, Commercial, Operational) and Connections node types (Robot, Capability, AI model, Organisation). The four slots validate **all pairs** (not only adjacent pairs), so they are safe in scatter-like layouts such as the graph.

| Slot | Hue | Light (on `#FFFFFF`) | Contrast | Dark (on `#161B24`) | Contrast | Observatory column | Connections node |
|---|---|---|---|---|---|---|---|
| 1 | navy | `#1F4E8C` | **8.31** | `#5281E0` | **4.94** | Research | Robot |
| 2 | ochre | `#A86A00` | **4.44** | `#D49A3A` | **6.97** | Experimental | Capability |
| 3 | teal | `#0E7C72` | **5.07** | `#2FB8A6` | **7.01** | Commercial | AI model |
| 4 | violet | `#7A5AC8` | **5.09** | `#D2A6F2` | **9.28** | Operational | Organisation |
| other | slate + hatch texture | `#8A93A3` | **3.10** | `#8A93A3` | **5.58** | "Other / unclear" | — |

**Computed separation (worst pair across all six pairs).** Light: worst CVD ΔE **9.3** (teal–violet, tritan); worst normal-vision ΔE **15.9** (navy–teal). Dark: worst CVD ΔE **10.4** (ochre–lavender, tritan); worst normal-vision ΔE **19.6** (ochre–teal). All six pairs clear the ≥ 8 CVD and ≥ 15 normal-vision targets in both modes. Light-mode navy–teal and teal–violet sit closest to the floors, so the Connections graph also separates them by node shape (see the encoding table below).

**Rules.**
- Text never wears series colour. Labels use `text.primary` / `text.secondary`, and coloured marks sit beside them. Text **inside** fills is allowed only on slots 1, 3 and 4 in light mode (white text ≥ 5.07:1). Slot 2 ochre with white is 4.44:1, which fails for small text, so slot 2 labels sit outside the mark.
- A 5th category is never a generated hue. It folds into "Other" (slate + 45° hatch) or the chart is faceted.
- **Colour follows the entity, not its rank.** Filtering must not repaint survivors.
- **Sequential** (coverage heat strips, claims-per-month): single navy ramp `#E6EEFA → #9DC0F2 → #5281E0 → #1F4E8C → #14263F`. Ordinal marks start no lighter than `#9DC0F2` on light surfaces.
- **No diverging red/green.** Where a diverging scale is needed (e.g. claims added vs deprecated), use ochre ↔ navy with a neutral grey midpoint (`#EEF1F4` light / `#2B3240` dark).
- **Texture channel:** a single 45° / 135° line fill, available by setting ("Patterns in charts"), in print and in `forced-colors`.
- **Never in the Observatory:** gauges, dials, red/amber/green status, cumulative "arriving" counters without denominators, maps of military deployments, countdown visuals (brief §11.3; IA Observatory framing rule).
- **Every chart has a table view** and a text summary. ≤ 4 series are direct-labelled and a legend is always present for ≥ 2 series.
- **One axis per chart.** No dual-axis charts.

**Connections graph styles** (shape + colour + line style; never colour alone):

| Element | Encoding |
|---|---|
| Robot node | Circle, slot 1, 2px `bg.surface` ring; maturity glyph badge at 4 o'clock |
| Capability node | Rounded square, slot 2 |
| AI model node | Hexagon, slot 3 |
| Organisation node | Diamond, slot 4 |
| Edge backed by demonstrated / deployed / independently verified claims | Solid 1.5px `text.secondary` |
| Edge backed only by **claimed** or **target** capabilities | **Dashed** 1.5px (6/4), with a text legend (IA label-display rule) |
| Edge with open conflict | Dotted with a "?" midpoint marker |
| Selected node / path | 3px `accent.default` outline; non-selected nodes dimmed to 40% opacity (not hidden) |
| Speculative concepts | **Never shown** in Connections (DL75); concept foundations link out instead |
| Military entities | Shown as text-only nodes (no imagery thumbnails) with the policy-level glyph; filtered off by default, as on the Observatory status board |

Layouts are precomputed server-side (no physics on phones), and every graph view has a list or tree twin (technical_feasibility.md (internal); IA accessibility rule 6).

### 3.11 Token snippet: semantic colours (JSON, W3C DTCG format)

```json
{
  "color": {
    "maturity": {
      "existing":    { "fg": { "$value": "{color.teal.700}" },    "bg": { "$value": "{color.teal.50}" },    "glyph": { "$value": "circle-filled" },  "border": { "$value": "solid" } },
      "emerging":    { "fg": { "$value": "{color.blue.700}" },    "bg": { "$value": "{color.blue.50}" },    "glyph": { "$value": "circle-half" },    "border": { "$value": "solid" } },
      "speculative": { "fg": { "$value": "{color.neutral.700}" }, "bg": { "$value": "#F0F1F4" },            "glyph": { "$value": "circle-dashed" },  "border": { "$value": "dashed" } }
    },
    "tier": {
      "rtf": { "ref": "maturity.existing", "glyph": { "$value": "square-filled" },  "label": { "$value": "Real foundation" } },
      "rdc": { "ref": "maturity.emerging", "glyph": { "$value": "diamond-filled" }, "label": { "$value": "Research-demonstrated" } },
      "ed":  { "ref": "maturity.emerging", "glyph": { "$value": "triangle-filled" },"label": { "$value": "Emerging" } },
      "he":  { "ref": "maturity.speculative", "glyph": { "$value": "diamond-outline" }, "label": { "$value": "Hypothetical" } },
      "fic": { "fg": { "$value": "{color.plum.700}" }, "bg": { "$value": "{color.plum.50}" }, "glyph": { "$value": "pen-nib" }, "border": { "$value": "hatch-45" }, "label": { "$value": "Fictional" } }
    },
    "valence": {
      "dream":     { "fg": { "$value": "{color.amber.700}" },  "bg": { "$value": "{color.amber.50}" },  "glyph": { "$value": "sunrise" } },
      "nightmare": { "fg": { "$value": "{color.indigo.700}" }, "bg": { "$value": "{color.indigo.50}" }, "glyph": { "$value": "moon-horizon" } },
      "mixed":     { "fg": { "$value": "#3D4453" },             "bg": { "$value": "#EEF0F3" },            "glyph": { "$value": "split-disc" } }
    },
    "fiction": {
      "banner": { "bg": { "$value": "{color.plum.700}" }, "fg": { "$value": "#FFFFFF" } },
      "border": { "$value": "{color.plum.600}" },
      "surface": { "$value": "{color.plum.50}" }
    }
  }
}
```

Dark-theme values live in a parallel `tokens/themes/dark.json` that overrides only semantic tokens. Components never branch on theme.

---

## 4. Component conventions

Every component in `packages/ui` is specified with the same fields: **Purpose · Anatomy · Variants · States · Accessibility · Do / Don't**, plus its data source where it renders content-model data (table names follow implementation_impact_assessment.md (internal) and [database_design.md](database_design.md)).

Shared rules for all components:
- Built on headless, accessible primitives (Radix UI primitives or React Aria [Proposal; see Decisions]) and styled with Tailwind using semantic tokens only.
- Server Components by default. Client Components only where interaction needs them (viewer, toggles, forms).
- Every interactive target is ≥ 24 × 24 CSS px (SC 2.5.8). Touch targets in the app shell and viewer are 44 × 44px.
- Visible focus on every focusable element: `focus.ring` 2px + 2px offset, never removed (SC 2.4.7, 2.4.11 Focus Not Obscured: sticky headers and the fiction banner reserve `scroll-padding-top`).
- Every state change that matters (view switch, filter applied, answer submitted) is announced via a polite live region.
- No component accepts a numeric "threat", "danger" or "risk score" prop. Type definitions in `packages/content-schema` exclude such fields (brief §15).
- Strings come from the i18n catalogue (§8). No hard-coded copy, no hard-coded product name.

States vocabulary used below: *default, hover, focus-visible, active/pressed, selected, disabled, loading, empty, error, offline*.

---

## 5. Components

### 5.1 App shell and navigation

**Purpose.** Seven plain destinations: Home · Robotics Universe · Dreams & Nightmares · Case Studies · Academy · Observatory · Profile (DL15). Staff see an extra "Studio" entry.

**Anatomy.** Skip link ("Skip to main content") → header (typeset wordmark, primary nav, search, account menu) → `<main>` → footer (trust pages: About and methods, Evidence standards, Content and information-hazard policy, Corrections, Accessibility, Licences, Privacy, Terms; endorsement lock-up; non-affiliation line).

**Variants.**
| Breakpoint | Pattern |
|---|---|
| ≥ `lg` | Horizontal top nav with all seven items; search field inline |
| `md` | Top nav with five items + "More" menu |
| < `md` (mobile) | **Bottom tab bar** with five items: Home · Universe · D&N · Academy · Profile (signed out: "Sign in"). Case Studies and Observatory sit in a **drawer** opened from a "Menu" button in the header. The drawer also lists the footer trust pages |

Bottom-bar labels are always visible (icon + text, `text.label`); no icon-only tabs. The D&N tab uses the split-disc glyph, not a moon or skull. "Future Robotics" is never a nav item; `/future-robotics` redirects (DL87).

**States.** Active item: `accent.subtle` background + `accent.default` text + 2px top indicator (bottom bar) or underline (top nav), plus `aria-current="page"`. The bottom bar hides on scroll-down only if reduced motion is off, and it reappears on scroll-up or focus. Offline: a neutral banner below the header (§5.25).

**Accessibility.** Landmarks (`header`, `nav aria-label="Primary"`, `main`, `footer`); drawer is a modal dialog with focus trap and Esc to close, focus returns to the trigger; bottom bar respects `env(safe-area-inset-bottom)`; reading order matches visual order.

**Do:** keep the nav plain ("Observatory", not "Intel"). **Don't:** add a "Command" metaphor, notification badges with counts, or streak flames.

### 5.2 Evidence label chips (family)

**Purpose.** Show, inline and compactly, the evidence class, confidence band, capability status and autonomy flags of a claim (brief §7 A2, A5).

**Anatomy.** `[glyph] [code or short label] [optional qualifier]`, e.g. `[flask] RD · Lab, 2019`. Expandable chips have a chevron and open the citation panel (§5.5).

**Variants.** `EvidenceClassChip` (IV/MD/RD/PR/UC); `ConfidenceChip` (High/Medium/Low); `CapabilityStatusChip` (Demonstrated · lab/demo/pilot/deployment; Claimed; Target); `AutonomyFlagChip` (Teleoperation reported; Contested; Editorial inference; Demonstration only; Withdrawn); `MarketingLanguageChip` ("Marketing term"). Sizes `sm` (24px high, for tables) and `md` (28px).

**States.** default; hover/focus (tooltip with full name, e.g. "Manufacturer documented: from the manufacturer's own materials"); expanded (if interactive); `UC` always shows the word "Unverified".

**Accessibility.** Codes are never read alone: accessible name is the full label ("Evidence class: Research demonstrated"). Tooltips are supplementary; the full text is also available in the legend and the citation panel. Chips that open panels are `button`s with `aria-expanded`.

**Do:** place the chip immediately after the claim it qualifies. **Don't:** colour evidence classes green-to-red, sum them, or sort a list by "strength".

### 5.3 Maturity badge

**Purpose.** Show Existing / Emerging / Speculative on every robot, claim and futures technology (brief §8).

**Anatomy.** `[maturity glyph] [label] [optional TRL band in mono]`, e.g. `◐ Emerging · TRL 5–7 (editorial inference)`.

**Variants.** `badge` (profile header, `md`), `inline` (claims, `sm`), `withTRL`, `discontinued` ("Existing, discontinued").

**States.** static. If the label was set by editor override, a small "i" opens the written rationale (IA maturity rule).

**Accessibility.** Text always visible. TRL shown with the words "editorial inference" whenever it is inferred (brief §8).

**Do:** show the entity label and claim labels independently (they can differ). **Don't:** use the maturity badge on speculative concepts as a whole; concepts use the fiction frame and per-element tier chips.

### 5.4 Last-verified stamp and policy notices

**Purpose.** Date every claim and every profile (brief §11.2 (1), (3)).

**Anatomy.** `[calendar-check] Last verified 2026-11-02` in `text.mono.sm`, `text.muted`. Profile-level variant adds "Full review" and the next scheduled re-verification ("Next check due by 2027-05").

**Variants.** `claim` (inline); `profile` (header); `source` ("Retrieved 2026-10-30", per snapshot); `dueForReverification` (neutral chip with clock-rotate glyph: "Due for re-verification"; never red); `corrected` ("Corrected 2026-11-20 · see log").

Related notices in the same family: `PolicyLevelNotice` ("Policy-level entry. {productName} describes military and security systems through human-authorisation structure, governance and law only, in text and 2D."), `NonAffiliationNotice` ("{productName} is not affiliated with or endorsed by {manufacturer}."), `ScenarioNotice` ("One possible future, not a prediction.").

**Accessibility.** `<time datetime>`; the full date is spoken in long form; relative phrases ("3 months ago") appear only alongside the absolute date.

**Don't:** say "live", "real-time" or "continuously updated" (brief §11.2 (3); DL20).

### 5.5 Source / citation panel with verbatim quote

**Purpose.** Answer "how do we know?" in one interaction (IA journey 1; brief §11.2 (1)).

**Anatomy.** Panel grouped by evidence class → source card: publisher · title (link) · published date · retrieved date · fetch mode ("read in full" / "seen as search summary only") · archived-copy link · **verbatim quote** (`text.quote`, 3px left rule in `border.control`, opening and closing quotation marks, the matched span highlighted with `accent.subtle` background + underline, not colour alone) · "Supports N claims" list. Syndicated copies grouped under one origin ("3 outlets repeating one press release").

**Variants.** `sidePanel` (desktop, right drawer 400px), `sheet` (mobile bottom sheet, full height), `inline` (expanded within the claim row), `conflict` (two sources side by side with dates, never averaged: "Two pages give different payloads (14 kg; 20.43 kg)").

**States.** loading (skeleton), archived link unavailable ("Archive unavailable; retrieved copy held by editors"), source deprecated (struck-through title + reason, still visible).

**Accessibility.** Opens as a non-modal complementary region on desktop (focus moves to its heading, Esc returns focus) and a modal sheet on mobile. Quotes use `<blockquote cite>`. Links state external destinations ("opens publisher site"). The quote is selectable text, never an image.

**Do:** show the exact span the claim rests on. **Don't:** paraphrase inside quotation marks, or reproduce more than the supporting span (copyright).

### 5.6 Claim row ("demonstrated vs claimed")

**Purpose.** The atomic display unit of the evidence model (brief §7 A5).

**Anatomy.** Statement · capability-status chip · context (lab/demo/pilot/deployment) · evidence-class chip · confidence · maturity (inline) · last-verified stamp · "Sources (n)" button. Marketing terms get the `MarketingLanguageChip` and stay in quotation marks.

**Variants.** `twoColumn` layout for attribute 5: **Demonstrated** column and **Claimed** column side by side (stacked on mobile with headings), Targets listed separately below; `compact` (Compare table cells); `conflict` (shows both values and a "Conflict" flag).

**States.** default, expanded (citation inline), due-for-re-verification, corrected, empty column ("No demonstrated capabilities publicly documented." shown, not hidden).

**Accessibility.** Rendered as a description list or table row with headers so screen readers announce column context ("Demonstrated: …"). Order in the DOM: statement first, then qualifiers.

**Don't:** animate or illustrate a claimed-only capability (IA viewer rule), or show a claim without its chips.

### 5.7 Evidence profile header and 11-attribute panel

**Purpose.** The core template (IA "Page anatomy").

**Header anatomy.** Name (`text.h1`) · manufacturer/developer · category chips · **maturity badge** · **deployment status chip** with date · **profile last-verified stamp** · editorial status · `NonAffiliationNotice` · "At a glance" row of four text facts (autonomy mode by context; human role; deployment status; evidence mix sentence, e.g. "12 claims: 2 independently verified, 8 manufacturer-documented, 2 publicly reported"). The evidence mix is a sentence plus an optional **unordered** segmented bar with labels, never a score, gauge or traffic light.

**11-attribute panel anatomy.** An ordered list of 11 `AttributeSection`s in the client's order (A1 Autonomy mode … A11 Ethical and governance questions). Each section has: number + title, plain-language one-liner, content (chips, claim rows, quotes), and an **empty-state sentence** that counts as present ("Not publicly documented", "Not established", "No limitations publicly documented. This does not mean none exist."). The Specifications block sits between A5 and A6.

**Variants.** `full` (profile page), `sectionNav` (sticky in-page nav listing A1–A11 on desktop; a "Jump to" select on mobile), `policyLevel` (military/security: A10 and A11 limited to human-authorisation, governance and law; `PolicyLevelNotice`; media region shows the 2D-by-policy line; **no "View in 3D" control rendered**), `compare` (for §5.14).

**States.** loading (section skeletons in fixed order, so layout does not jump), version view ("You are viewing the page as published on 2026-06-01" banner with link to current), corrected.

**Accessibility.** Each attribute is a `section` with an `h2`; sticky nav uses `aria-current="location"`; A1 autonomy chips and their sources are reachable within one interaction (IA journey 1 key test).

**Don't:** collapse A6 Limitations, A7 Safety mechanisms or A8 Known uncertainties behind a lens or sign-in; they are never gated (brief §10.5).

### 5.8 Autonomy timeline

**Purpose.** Show how autonomy mode and human role vary **per mode, per deployment context and over time** (A1, A4; the Autonomy lens).

**Anatomy.** Horizontal time axis (years) × rows per context (e.g. "Phoenix ride-hail", "Highway testing"). Each segment shows the autonomy mode label on RobotID's six-step scale and the supervision structure, with evidence chip and dates (`valid_from`–`valid_to`). Flags (Teleoperation reported, Contested) appear as markers with text.

**Variants.** `timeline` (≥ `md`), `list` (mobile and screen readers: a chronological table "From · To · Context · Mode · Human role · Evidence"), `compact` (single context).

**States.** "Not established" segments shown as dashed outline with the text; withdrawn assessments struck through with reason.

**Accessibility.** The table twin is the canonical representation; the visual timeline is `aria-hidden` with a "View as table" toggle placed before it. Segment labels never rely on colour: the scale step is written in each segment.

**Don't:** plot autonomy as a rising line or "autonomy score", or sort robots by "most autonomous" (brief §7 display rule).

### 5.9 Content note and skip route

**Purpose.** Informational notes before sensitive material, offering a real choice (DNF D8; Dragonfly design §2; concern C57). Not a "trigger warning", not an alarm.

**Anatomy.** Neutral card (`bg.sunken`, `radius.lg`, info glyph, not a warning triangle): title "About this {case|view|section}" · topic sentence · what it does **not** contain ("No violence happens, and nothing describes how harm could be done.") · duration · three actions: **Start**, **Read a summary first**, **Skip** (to the named alternative route: "Skipping does not affect your rank: an alternative case covers the same competencies.") · Support link to the vetted support list.

**Variants.** `gate` (full-width before stage 1 of Dragonfly), `viewSwitch` (shown when switching to the DRAGONFLY NIGHTMARE view: "Continue to Nightmare view" / "Stay on Dream view"), `inline` (incident material in A6, medical content), `persistentSupportLink` (case header on every stage).

**States.** Acknowledged choices are remembered per item for the session only (no permanent "don't show again" for gates; [Proposal]). A signed-in reader can have the notes on robot pages and standard cases folded to one line that opens (PRF-03, 2026-12-31); concepts and `dn_seven_stage` cases always show theirs in full.

**Accessibility.** Heading + regular text; buttons are equal in visual weight (Skip is not de-emphasised); focus lands on the note's heading; no timer.

**Do:** state the topic plainly. **Don't:** use red, warning triangles, "GRAPHIC CONTENT" stamps, blurred-image teases or dramatic copy.

### 5.10 Fiction label banner and in-canvas watermark

**Purpose.** "SPECULATIVE CONCEPT — FICTIONAL" on every view of a concept (DL76; extension spec §5).

**Anatomy (banner).** Full-width bar, `fiction.banner.bg`, `radius.none`, height 40px (mobile) / 44px: pen-nib glyph · **"SPECULATIVE CONCEPT — FICTIONAL"** (uppercase, `text.label` 600, +0.06em) · concept code name · module tagline "A speculative robotics universe by Ikarus AI Labs" (hidden < `sm`, moved into the header below) · "How we label fiction" link.

**Variants.** `pageBanner` (sticky at top below the app header, `z.sticky`; **never scrolls away, including on mobile**: IA template rule), `cardBadge` (listing cards, search results under "Speculative concepts (fictional)", related panels, Home features: compact plum chip "Fictional concept" beside the title), `stageHeader` (case/challenge player: "Fictional case study: people, places and organisations are invented"), `print` (header and footer of every printed page), `ogBurnIn` (share card; §5.15).

**In-canvas watermark** (3D viewer): rendered **inside the WebGL scene** as a screen-space overlay pass so it survives screen capture (extension spec §5):
- Opaque corner plate, top-left inside the frame: `#6E2A6E` with white text "SPECULATIVE CONCEPT — FICTIONAL" (9.46:1), 12px min rendered size at DPR 1, padding 6/10px.
- Plus a low-opacity diagonal repeat of "FICTIONAL CONCEPT" at 6% opacity across the canvas. It is decorative and `aria-hidden`; the plate is the legible label.
- Also present in the 2D fallback images (baked into the pixels by the asset pipeline).

**Accessibility.** The banner is a `region` with `aria-label="Fiction notice"` and its text read once on page load; it does not trap focus. The sticky banner's height is added to `scroll-padding-top` so focused elements are never hidden (SC 2.4.11). In forced-colours mode the banner keeps its text and gains a `CanvasText` border.

**Don't:** let any concept surface render without the banner or badge; the component library ships `ConceptShell`, which renders the banner itself, and concept pages cannot opt out (lint rule + visual regression test).

### 5.11 AI-imagery caption and image frame

**Purpose.** AI-generated imagery is never presented as photographic evidence (brief §9.1; DL79; extension spec §7.1 I1–I2).

**Caption patterns [BINDING wording from DL79 / extension spec I2; see Decisions §D4 for the short form].**
- **On-image corner badge** (baked into pixels, bottom-left, opaque plum plate): "AI-generated illustration — speculative concept" (DL79 wording). For human-made art: "Artist's concept — speculative".
- **Caption under the image** (visible at first exposure):
  - AI-generated: "SPECULATIVE CONCEPT — FICTIONAL. AI-generated illustration (artist's concept), {tool}, {date}. Not a real device; not a photograph."
  - AI-assisted / composite: "…AI-assisted illustration (artist's concept): AI-generated base edited by {illustrator}, {date}. Not a real device; not a photograph."
  - Human-made: "SPECULATIVE CONCEPT — FICTIONAL. Artist's concept by {illustrator}. Not a real device."
- **"About this image"** button opens provenance from `concept_assets` / `asset_provenance_log`: creators, AI involvement, tools, date, IPTC digital source type, C2PA status.

**Variants.** `inline`, `hero`, `gallery`, `lightbox` (caption stays visible in lightbox), `thumbnail` (badge only, with the full caption in the accessible name).

**States.** loading (blur-up placeholder with the badge already visible), error (2D fallback text description).

**Accessibility.** `alt` text describes the image **and** states it is a fictional illustration ("Illustration of a fictional dragonfly-sized research robot on a lab stand"); the caption is a `<figcaption>`. Badges have ≥ 4.5:1 text contrast on their opaque plate.

**Do:** use this component for every concept image; the asset pipeline refuses to publish a concept asset without provenance and caption data (IA automated checks). **Don't:** ever place AI imagery on a real-robot evidence profile (DL79; I5), or show a real photo inside a concept view without the `RealWorldReference` treatment.

### 5.12 Perspective panels (Dream / Nightmare / Dual-Use)

Not in the original list, but required by the template and enforcing the balance rules structurally.

**Anatomy and rules.**
- `DreamPanel`: required slot `whatCouldGoWrong` ("What could go wrong, and who is left out?", DNF B2). Missing slot → type error and Studio check failure.
- `NightmarePanel`: required slots `mitigations` (boxed: type · actor · reference) and `whatYouCanDo` (AREA prompts) (DNF B1). Optional `contentNote`.
- `DualUsePanel`: side-by-side table "Beneficial application | Harmful application" of the **same** foundation, plus "Who benefits, who bears the risk".
- Every factual sentence carries a tier chip (extension spec §4 rule 3).

**Accessibility.** Tabs (`role="tablist"`) synchronised with the 3D view switch; arrow keys move between tabs; the active tab and its change are announced; panels keep their own headings.

### 5.13 3D viewer chrome

The viewer lives in `packages/viewer3d`; its chrome components live in `packages/ui/viewer` so that real-robot and concept viewers share behaviour and differ only in frame and permitted features.

**Anatomy.**
```
┌ frame (real: radius.lg neutral border │ concept: plum hatched, square, watermark plate) ┐
│ [Mode switcher: Explore · Anatomy · Capability]          [2D] [Fullscreen] [About]    │
│                                                                                       │
│                    WebGL canvas (frameloop="demand")                                  │
│        hotspot markers (numbered)                                                     │
│                                                                                       │
│ [◀ rotate] [rotate ▶] [▲] [▼] [＋ zoom] [－ zoom] [Reset] [Views: Front Side Top]     │
│ [Animation controls ▷ ❚❚ ⏮ ⏭ scrub]       caption: "illustrative motion…"            │
└───────────────────────────────────────────────────────────────────────────────────────┘
 Fidelity label · licence and attribution · non-affiliation notice      | Hotspot list / spec panel (HTML)
```

**5.13.1 Mode switcher (Explore / Anatomy / Capability).** Segmented control (`role="radiogroup"`), each option ≥ 44 × 32px with icon + text. Capability mode includes the Safety-and-oversight layer toggle. Simulation mode does not exist (DL41). Concepts use the same switcher labels plus the Dream/Nightmare toggle.

**5.13.2 Hotspot markers and panels.** Numbered circular markers, 28px visual / 44px hit area on touch, 24px minimum on desktop; 2px `bg.surface` ring; number in mono. Marker carries the **evidence chip** (real robots) or **tier chip** (concepts) in its accessible name and in the panel. Panel: title, claim row or concept element, source line, "Projected from: …" for HE. **No claim, no hotspot; no element, no hotspot** (IA; extension spec §7.2). A keyboard-navigable **hotspot list** in the side panel mirrors every marker; selecting either one focuses the other and moves the camera (cut under reduced motion). Occluded hotspots show as hollow markers and remain in the list.

**5.13.3 Configuration animation controls.** Play/Pause, Step back/forward (named configurations, e.g. "Capsule" → "Unfolding" → "Walker"), scrubber with keyboard (← → by 1 step, Shift for 10%), speed 0.5×/1×. Caption always visible: real robots "Illustrative motion, not recorded behaviour" + claim and context; concepts "Illustrative animation of a fictional concept. Not a real device or recorded behaviour." Reduced motion replaces playback with the **keyframe stepper** (§3.8). Animations never auto-play.

**5.13.4 Dream/Nightmare toggle (concepts).** Three-option segmented control **DREAM · NIGHTMARE · DUAL-USE** with sunrise / crescent / fork glyphs, synchronised with the perspective tabs (§5.12). Switching changes annotation layer, hotspot subset, panel set and backdrop mood (§6.3); **the model geometry never changes** (extension spec §7.2). For DRAGONFLY, entering NIGHTMARE first shows the `viewSwitch` content note (§5.9). State is announced ("Nightmare view: 6 risk and safeguard hotspots").

**5.13.5 Reset, fullscreen, 2D.** Reset returns camera, mode and animation to defaults. Fullscreen uses the Fullscreen API with an in-viewer Exit button and Esc; the fiction plate and captions remain in fullscreen. **2D** switches to the annotated 2D illustration with the same numbered callouts and the HTML spec panel.

**5.13.6 Alternatives to drag (WCAG 2.5.7) and keyboard.** Every drag has a single-pointer button alternative: rotate left/right/up/down, zoom in/out, reset, preset views. Keyboard map (shown in a "Controls" popover): arrows rotate; `+`/`-` zoom; `0` reset; `1–4` preset views; `Tab` cycles hotspots; `Enter` opens; `Esc` closes panel; `Space` play/pause. The canvas is focusable with a visible focus ring and an `aria-describedby` text alternative summarising the model and listing hotspot count.

**5.13.7 Target size (WCAG 2.5.8).** All viewer buttons ≥ 24 × 24 CSS px with ≥ 8px spacing on desktop; 44 × 44px on touch layouts.

**5.13.8 2D fallback.** Automatic when WebGL 2 is missing, the device fails the performance check (`PerformanceMonitor` `onFallback`), the user setting "2D by default" is on, or the asset fails to load. Fallback copy: "Showing the 2D view. All facts are available here." For `sensitive_system_no_3d` entities the 3D control is **not rendered** and the media region states "Shown in 2D by policy: {productName} does not present military or security systems as interactive models" (IA).

**Variants.** `realRobot` (neutral frame, fidelity label "Genuine model" / "Illustrative asset: not an official model", licence and attribution line, non-affiliation notice); `concept` (plum hatched frame, watermark plate, "About this model" button stating fictional status, makers, AI involvement, tools, date, licence, what animations do and do not represent); `conceptSwarm` (instanced; coordination animation controls labelled "Illustrative coordination"); `restricted` (`concept_3d_restricted` flag: enforces the per-concept allowed-animation list from extension spec §7.3).

**States.** loading (progress text "Loading model 2.1 MB of 6.4 MB", 2D image shown meanwhile), ready, error (fallback), offline (2D if cached; otherwise text spec panel), low-power (DPR reduced, notice).

**Don't:** auto-rotate, add physics, free driving, flight paths, mission or pursuit play, targeting overlays, HUD graphics, numeric sensor ranges, or any "menacing" model variant.

### 5.14 Comparison table

**Purpose.** Compare 2–3 profiles attribute-by-attribute with **no aggregate score** (IA journey 3).

**Anatomy.** Sticky first column (attribute names A1–A11 + Specifications); one column per robot with header (name, maturity, status, last verified, remove). Cells use `compact` claim rows and the same empty-state sentences. Differences can be highlighted with a "Show differences only" toggle (outline marker, not colour).

**Variants.** desktop table; mobile: **attribute-first** stacked layout (one attribute at a time, robots as rows) with a swipeable attribute selector that also has Prev/Next buttons (no drag-only).

**Accessibility.** Real `<table>` with `scope` headers; caption names the compared robots; horizontal scroll region is focusable and labelled.

**Don't:** add totals, "winner" markers, rank order, or sort by any attribute other than factual fields. Speculative concepts cannot be added to Compare.

### 5.15 Share card and Open Graph image templates

**Purpose.** Labels survive outside the product (DL76, DL79; concern C50).

**Variants.** `profileCard` (name, maturity, status, last verified, wordmark lock-up); `conceptCard` (plum hatched frame **burned in**, "SPECULATIVE CONCEPT — FICTIONAL" plate, "AI-generated illustration — speculative concept" badge where applicable, tagline); `articleCard` (label bar: futures class · valence · maturity; "One possible future, not a prediction"). Generated server-side at 1200 × 630.

**Rules.** Labels are in the pixels, not only metadata. Text in the image ≥ 28px. Fiction plate occupies ≥ 6% of the image area [Proposal].

### 5.16 Connections graph node and edge styles

See §3.10 for encodings. **Anatomy:** canvas or SVG graph with legend (shapes, line styles), zoom buttons (+/−/reset; no drag-only pan: arrow buttons and keyboard pan), node detail panel (claims backing each edge, with evidence chips), and a **List / Tree** toggle placed before the graph.

**States.** focus traverses nodes in a logical order (by type then name); selected path announced ("Unitree G1 → uses capability → Whole-body control, 3 claims"). Large graphs render a "Showing 60 of 240 nodes; filter to narrow" notice rather than a hairball.

**Don't:** size nodes by "power", "danger" or "autonomy"; node size encodes only degree (number of claim-backed links), and that is stated in the legend.

### 5.17 Case and challenge stage card

**Purpose.** One stage of the deterministic case engine, including the D&N seven-stage template (DL81).

**Anatomy.** Stage header (stage n of N, stage type name, e.g. "Stage 4 · Investigate hypothetical risks"; for concepts the `stageHeader` fiction line; persistent Support link where a content note applies) → situation update → "What you know / What is not known" two-column list → decision options (§5.18) → structured justification (select stakeholders, risks, principles; optional free text marked "Not scored") → Continue. A **step log** drawer lists every prior stage and choice; Pause and Exit save progress.

**Variants.** `standard`, `dnTemplate` (stage-type icon per the seven stages), `dragonfly` (text and 2D only; **no 3D asset**; link to the concept profile at the debrief only).

**States.** not started, in progress, submitted (server is computing feedback: "Checking your reasoning…" with no fake progress bar), completed, paused.

**Accessibility.** No default timer (IA). If a case uses optional time pressure, it is announced and can be turned off (SC 2.2.1). Each stage change moves focus to the stage heading.

### 5.18 Decision options

**Anatomy.** Radio cards (single choice) or checkbox cards (multi-select), each: title, one-line description, optional "What this would need" note. Always includes **"Gather more information or escalate"** (IA). Card target is the whole card (≥ 44px high).

**States.** default, hover, focus, selected (2px `accent.default` border + check glyph + `aria-checked`), disabled (only after submission), revealed consequence (after submit: consequence text appears under each option the learner chose; untaken options can be expanded "What would have happened").

**Don't:** mark options as "correct/wrong" in red/green. Consequences reveal trade-offs and missing information.

### 5.19 Rubric feedback

**Purpose.** Criterion-by-criterion feedback on reasoning quality (R1–R6, plus R7 Balanced reasoning for D&N; DL29, DL80).

**Anatomy.** For each criterion: name · the learner's level shown as **text** ("Proficient") plus a four-step segmented indicator (Beginning · Developing · Proficient · Advanced; segments filled up to the level, labelled) · "What we saw" (quoting the learner's structured choices) · "To reach the next level" · exemplar reasoning path (expandable) · competency evidence recorded ("Recorded: Safety awareness · Apply"). D&N debrief shows the **six challenge dimensions** and their roll-up into the five competencies as a small mapping table.

**Rules.** Feedback language is informational ("named a safeguard but not who applies it"). R7 copy makes clear that fear-only **and** benefit-only conclusions both score low. No overall percentage headline; dimension scores (0–100) are visible to the learner only.

**Accessibility.** Indicators have text equivalents; the mapping is a table.

### 5.20 Quiz items

**Variants.** single choice, multiple select, label-assignment (assign evidence class, maturity label, futures class or classification tier to an item: implemented with select menus or click-to-assign buttons, **not drag-and-drop only**, SC 2.5.7), ordering (with Move up/Move down buttons), short structured justification.

**Anatomy.** Question stem (may embed a claim row or quote) · options · Submit · feedback ("why", with link to the claim) · "Check again later" note for spaced re-checks.

**States.** unanswered, answered, submitted, feedback shown, re-check scheduled. Feedback uses check / info glyphs and text, not green/red alone.

**Rules.** No countdown timers. No streaks. Held-out items are visually identical to practice items, but the "practice" label appears on practice items.

### 5.21 Progress and level display

**Purpose.** Show rank as learning, not status (DL33).

**Anatomy.** **"Level 3 · Safety Specialist"** (`text.h3`) · the mandatory line in `text.secondary`: **"Levels reflect learning on {productName}, not a professional qualification."** · five dimension rows (name, level as text Recognise/Apply/Decide/Contribute, a four-step indicator, "Evidence (n)" link) · "Next level" card listing **unmet criteria** as a checklist, not a points gap or percentage.

**Variants.** `profile` (full), `compact` (Academy sidebar: "Level 2 · Robotics Analyst" + next criterion), `rankCatalogue` (Academy "Ranks and badges" page listing all five ranks with criteria).

**Rules.** Private: never rendered on any public route. No progress-bar animation loops, no "x% to next level", no XP. Rank names are shown only in the "Level n · Name" form, never as titles before a user's name.

### 5.22 Badge and achievement medallions (core vs special)

**Purpose.** Informational markers of demonstrated competence (DL34, DL35, DL82, DL88).

**Core badges** (Evidence & Claims, Sensing & Perception, Autonomy & Human Control, Human Oversight, Responsible Innovation, Dual-Use Awareness, Futures Thinking, Safety & Resilience):
- **Shape:** circle medallion, 64px (list) / 96px (detail), `radius.full`, single-colour line pictogram (e.g. magnifier, sensor waves, hand-over-loop, eye-with-person, sprout-in-gear, forked path, horizon-compass, life-buoy) on `bg.sunken`, 2px `border.control` ring.
- **Label:** badge name + competency stage ("Sensing & Perception · Apply").
- **Footer:** "Unlocks: Sensor lens" (informational: "You're ready for…").

**Special achievements** (Daybreak, Lantern, Twin Paths, Signal Reader, Tomorrow's Steward, Foresight Architect):
- **Shape:** **rounded hexagon** medallion (distinct silhouette from core badges) with a thin double ring; pictograms drawn from the dawn/dusk vocabulary (Daybreak: sunrise; Lantern: lantern; Twin Paths: forked path with sun and crescent; Signal Reader: waveform with tier glyphs; Tomorrow's Steward: hand holding a seedling-and-gear; Foresight Architect: horizon compass over a plan grid).
- **Colour:** neutral ink plus a thin amber-to-indigo two-tone ring (twilight). It is not plum, because achievements are real learning, not fiction.
- **Subtitle (mandatory):** "Dreams & Nightmares achievement" + one-line plain description; descriptions that refer to concepts say "fictional concepts" (extension spec §5).
- Displayed in a **separate section** from core badges, never interleaved (DL82); no lens unlock line.

**States (both).** `notEarned` (outline only, criteria visible: "What this recognises" and "How to earn it"), `inReCheck` ("First pass complete; re-check available from 2026-12-17"), `earned` (filled, date earned, "See your evidence").

**Rules.** No rarity tiers, no glitter, no confetti, no sound, no share-to-social button in the MVP (no public profiles). Award notification is a quiet inline card on the next page load, not a modal. No badge appears for reading or viewing Nightmares (DL35).

**Accessibility.** Medallions are images with alt text = name + state; state also in text.

### 5.23 Observatory metric card

**Purpose.** Counts with denominators and coverage (brief §11.3; IA Observatory rules).

**Anatomy.** Title ("Claims re-verified this month") · value (`text.h2`, tabular) · **denominator** in the same line ("38 of 412 claims due") · **coverage caption** (mandatory, fixed): *"Counts reflect what {productName} has researched and verified, not the state of the world. A rising number of tracked systems is not evidence of increasing threat."* · snapshot date ("Snapshot 2026-12-01") · research-budget note where relevant · "View as table" and "Method" links. Optional sparkline (single navy series) with a text summary.

**Variants.** `count`, `transition` ("Moved from Pilot to Commercially available, 2026-03-31, [MD]"), `coverage` (profiles per category vs target), `corrections` (count + link to log).

**Rules.** No gauges, dials, alarm colours, up/down red/green deltas or "arriving" counters. Deltas are neutral ink with ▲/▼ glyphs and words ("12 more than November"). Data from `observatory_snapshots`.

**Accessibility.** Card is a `figure` with `figcaption`; sparkline `aria-hidden` with a text summary.

### 5.24 Forms, including the sign-up 18+ screen

**General form rules.** Labels above inputs (never placeholder-only); helper text below; errors inline with `system.error` icon + text and an error summary at the top linked to fields (SC 3.3.1, 3.3.3); `autocomplete` attributes (SC 1.3.5); no CAPTCHA puzzles (SC 3.3.8: invisible Turnstile/hCaptcha only); redundant entry avoided (SC 3.3.7); input height 44px; `border.control` outlines.

**Sign-up (`/auth/sign-up`) anatomy [BINDING: DL08; brief §5.1].**
1. Heading "Create your account" + one line: "{productName} is for adults aged 18 and over."
2. **Neutral date-of-birth age screen**: three separate numeric fields (Day, Month, Year) with labels; no pre-filled year, no "Are you over 18?" yes/no checkbox, no wording that hints at the answer. If under 18: a neutral, non-punitive message ("Sorry, {productName} is only for adults. You can still read public pages without an account."), no retry hint; only the outcome is recorded for the LTBA record per [database_design.md](database_design.md); the entered date is never stored. The screen is one layer and a record, **not the control that keeps children out** (#DL162; ADR-015), so its copy must not claim to verify age.
3. Email; sign-in by email OTP / magic link only (Supabase Auth; no passwords, #DL98, approved 2026-12-10); one-time code field allows paste and autofill (`autocomplete="one-time-code"`).
4. Terms and privacy: links plus separate, **unticked** consent checkboxes where consent is the lawful basis (e.g. optional retrieval reminders, off by default).
5. Primary button "Create account"; endorsement lock-up below the form.
No mascots, no child-appealing illustration (DL14).

**Other forms.** "Report an error" (to editors only; user-to-provider), settings (reduced motion, 2D by default, text size, patterns in charts, theme, privacy choices including the analytics opt-out, #DL163), data export and delete (destructive delete requires typed confirmation and explains consequences), "Request erasure of my data" (#DL165) and the data-protection complaint form on `/privacy#complaint` and in Profile → Data (#DL164: plain fields, no account needed, optional reply email, the reference shown on submit as the acknowledgement, no CAPTCHA puzzle). Privacy controls default to the most protective option and use no nudging copy (Children's Code-conformant defaults for all users, #DL162).

### 5.25 Empty, error and offline states

| State | Pattern | Example copy |
|---|---|---|
| Empty attribute | Sentence that counts as content | "Not publicly documented." |
| Empty list (filters) | Explain + action | "No profiles match 'Existing' + 'Marine'. Clear a filter." |
| Empty profile area | Next learning step | "No badges yet. Badges recognise demonstrated reasoning; start with an assessed check." (links to the assessed checks) |
| Error (page) | What happened, what still works, retry | "We couldn't load the sources panel. The claims are still shown. Try again." |
| Error (3D) | Fallback to 2D automatically | "We couldn't load the 3D model. The 2D view and all facts are below." |
| Offline (PWA, Serwist) | Neutral banner + cached content marked | "You're offline. Showing pages saved on 2026-12-08. Dates on this page may be out of date." Cached profile shows its own last-verified stamps |
| Offline action | Queue nothing that scores | "Quiz answers need a connection so they can be checked on our server." (server-side scoring only) |
| 404 | Plain | "This page doesn't exist or has moved. Search the catalogue." |
| Not permitted (Studio) | Role-aware | "Only senior editors can give second approval." |

Illustrations for empty states are simple line drawings in neutral ink; no robots in distress, no broken-robot jokes.

### 5.26 Studio (editorial) components

Studio (`/studio/**`) is dense and procedural. It uses the same tokens with a `density="compact"` variant (row height 36px; targets still ≥ 24px).

**5.26.1 Review queue.** Table of review packets: item · content type · state (Draft, Automated checks, Editorial review, Policy review, Second approval, Approved, Published, Due for re-verification) · policy flags · assignee · age · due date. Filters by state, type, flag; saved views ("Awaiting my second approval"). State uses text + glyph chips (neutral). Sorting allowed on factual fields only. Keyboard: `j/k` row navigation, `Enter` open (documented, optional).

**5.26.2 Diff view.** Side-by-side and unified modes for claims, profile versions, concept elements and editorial sections. Additions: `accent.subtle` background + "+" gutter glyph + underline; removals: `bg.sunken` + "−" glyph + strikethrough. Never red/green alone. Field-level diffs for structured data (evidence class MD → IV shown as chips with an arrow). Verbatim-quote verification status per claim ("Quote verified against snapshot 2026-11-30").

**5.26.3 Policy-flag indicators.** Chips for `sensitive_system_no_3d`, `policy_level_only`, `defence_variant`, `second_approval_required`, `content_note`, `info_hazard_reviewed`, `fictional_concept`, `ai_generated_media`, `concept_3d_restricted`. Each: glyph + text + tooltip with the rule. Blocking checks appear in a **Checks panel** as a list ("Blocked: Nightmare perspective has no mitigations box") with links to the field. Passed checks show a check glyph and the reviewer/date.

**5.26.4 Second-approval control.** Visible only to `senior_editor` and `admin` on items in `SecondApproval` state. Anatomy: summary of first approver (name, date) · checklist (information-hazard uplift test result, balance rules, resemblance check for concept assets, external review reference where required) · **Approve** and **Return to draft** buttons · mandatory rationale text field. Rules: the first approver cannot second-approve (button disabled with reason "You approved this item at the first stage; a different senior editor must give second approval"); Approve requires all checklist items ticked; confirmation dialog names the irreversible consequence ("Publishing creates an immutable version and a public publication event"). All actions write to `reviews` / `publication_events` (see [database_design.md](database_design.md)).

**5.26.5 Concept asset register row.** Thumbnail with fiction plate · provenance (AI involvement, tools, IPTC type, C2PA status) · content-policy check · likeness check · uplift review link · status. Missing provenance blocks publish.

**Accessibility.** Studio meets the same WCAG 2.2 AA target; data tables have proper headers; destructive actions use `system.error` colour + icon + explicit verb.

### 5.27 Supporting primitives (summary)

Button (primary, secondary, tertiary/link, destructive-Studio-only; sizes sm 32px / md 40px / lg 48px), IconButton (with tooltip and `aria-label`), Link (underlined in body text), Tabs, SegmentedControl, Accordion, Dialog, Sheet, Drawer, Tooltip (supplementary only), Popover, Select/Combobox, Checkbox, Radio, Switch, Toast (polite; never for awards or Nightmare content), Skeleton, Table, Pagination, Breadcrumbs, Tag (category), SearchField (results grouped: Robots / Articles / Cases / "Speculative concepts (fictional)").

---

## 6. Imagery and 3D art direction

### 6.1 Real robots: licensed, neutral, documentary [BINDING: brief §12, §13; DL40, DL42]

| Aspect | Direction |
|---|---|
| Eligibility | Civilian and commercial systems with a complete `assets_3d` / `asset_licences` record only. Military and security systems (`sensitive_system_no_3d`) never get 3D; the control is not rendered. Policing deployments of civilian platforms (e.g. Spot) are shown in the commercial configuration only |
| Sources | Priority per brief §12: MuJoCo Menagerie BSD/Apache/MIT → manufacturer ROS packages with clear licences → commissioned generic models → Sketchfab CC-BY after per-asset review. Never Sketchfab Editorial, NVIDIA Isaac Sim assets, or UR "Graphical Documentation" meshes |
| Lighting | **Neutral studio**: soft three-point light (key 45°, fill 50% intensity, rim subtle), colour temperature ≈ 5000–5500K, a neutral image-based light (studio HDRI, self-hosted). No coloured gels, no low-key drama, no volumetric fog, no lens flares |
| Backdrop | Light: `#F2F4F7` → `#E6EAF0` vertical gradient; dark: `#1E2430` → `#161B24`. A soft contact shadow on a neutral ground disc. No environments (no battlefields, streets, warehouses at night) |
| Camera | Eye-level or slightly elevated three-quarter default; 35–50mm-equivalent field of view. **No low-angle "heroic" or menacing shots**; no Dutch angles |
| Materials | As shipped in the licensed model; no added weathering, battle damage, camouflage or decals. Manufacturer decals stripped unless needed for identification (trademark rule) |
| Scale cue | Optional neutral human silhouette or 1m scale bar (real robots only), toggled from the viewer, labelled "Scale reference" |
| Labels | Fidelity label ("Genuine model" / "Illustrative asset: not an official model"), licence and attribution, non-affiliation notice on every 3D view |
| Motion | Only illustrative motion of **demonstrated** capabilities, captioned "illustrative motion, not recorded behaviour" (DL41) |
| 2D | Annotated diagram, licensed photo or render; same callout numbering as 3D hotspots |

### 6.2 Speculative concepts: distinct stylisation that cannot pass as a product [BINDING: DL76, DL78, DL79, DL90; extension spec §7]

The concept look is **"design-study prototype"**: honest about being imagined, legibly non-commercial and non-military.

| Aspect | Direction |
|---|---|
| Stylisation | Clean, slightly idealised industrial-design rendering: matte ceramic-white and pale warm-grey shells, exposed mechanism in brushed metal, **plum accent detailing on joints** (the fiction hue appears on the object itself). Visible panel seams and "prototype" signals (test-stand mounts, calibration markers, tethers). Not photorealistic product photography and not cinematic concept art |
| Distinctness from real products | No brand-like logos, no product names on the object, no packaging or retail staging; code names appear only in the UI, never as markings on the model |
| Distinctness from military systems | **No olive, tan, grey-camouflage, matte-black "stealth" or naval-grey finishes**; no insect-realistic or camouflage finish (DRAGONFLY); no rotorcraft silhouette resembling the Black Hornet; no swarm massing (SWARM); resemblance review against real military systems recorded in `asset_provenance_log.likeness_check` |
| Settings | Abstract stands, lab benches, terrain tiles or soft gradient studios. **No real places, venues, streets, homes that look real, ports or identifiable infrastructure.** Outdoor scenes only for civil SWARM configurations on an abstract agricultural or environmental tile |
| People | No photorealistic identifiable people. Where people are needed (e.g. GUARDIAN care context), use stylised, non-identifiable figures, never as victims, targets or wrongdoers |
| Scale | DRAGONFLY: no scale cues beside people (extension spec §7.3) |
| Numbers | No numeric performance labels for fictional capabilities, anywhere in imagery or 3D (ranges, endurance, speed, sensor angles) |

**Universal prohibited visual elements** (release-blocking checks in the Studio concept asset register; extension spec §7.3 and I6–I8):
weapons; projectiles; payload bays, compartments or release mechanisms; targeting reticles, crosshairs, lock-on boxes; HUD overlays; attack, mission, pursuit, interception or convergence animations; flight paths; real places, people, insignia, uniforms, trade marks or logos; injury or harm imagery; numeric performance labels for fictional capabilities; real military look-alikes.

**Per-concept constraints** (summary; the authoritative list is extension spec §7.3): CHRYSALIS: no concealment scenes or internal compartments; HUMMINGBIRD: no species mimicry, no camera-feed simulation, no outdoor urban scenes; ABYSS: no identifiable infrastructure or naval styling; SWARM: civil configuration, illustrative coordination only, no aerial massing or convergence; DRAGONFLY: lab test stand with visible tether, sensor envelope never directed at a person, vehicle or venue, no multiples, never inside the case study; GUARDIAN: no force against a person, no intimate home settings, no likeness of real products.

### 6.3 Dream and Nightmare moods: same object, different light

| Perspective | Backdrop | Light | Annotation style |
|---|---|---|---|
| DREAM | Warm dawn gradient (light `#FBF3E6` → `#F2F5FA`; dark `#33260F` → `#161B24`) | Warm key (≈ 4500K), soft | Benefit and application hotspots; sunrise glyphs |
| NIGHTMARE | Cool dusk gradient (light `#E9EBF8` → `#F2F4F7`; dark `#232842` → `#161B24`) | Cool key (≈ 6500K), **same intensity** as Dream; never dark or low-key | Risk, failure and **safeguard** hotspots; crescent glyphs; each risk hotspot paired with a safeguard hotspot |
| DUAL-USE | Neutral studio, split annotation columns | Neutral | Both sets side by side with a fork glyph |

Text over these backdrops always sits on `bg.surface` panels, so contrast does not depend on the gradient (`#161B24` on `#FBF3E6` is **15.67**; `#E8ECF2` on `#232842` is **12.18**). The Nightmare mood is **evening, not horror**: no red, no smoke, no glitch, no shaking camera, no ominous audio (the product ships no audio in the MVP).

### 6.4 2D imagery and licensing reminders [BINDING: brief §13.3; DL40; concern C12]

- **Every 2D image needs an `assets_2d` record** with source, rights holder, licence, permitted use, required disclaimer, insignia handling and reviewer, just like 3D.
- **Do not assume government imagery is public domain.** US federal works are not protected by US copyright, but DVIDS warns some content may belong to third parties, restricts insignia use in commerce, and asks commercial users to obscure distinctive military markings. UK Crown-copyright/OGL exclusions were not verified. Manufacturer press-image terms were not researched.
- **Military and security entries:** 2D only; no combat or "action" photography; prefer diagrams of human-authorisation structures and governance relationships (brief §13.2). No kill chains or engagement sequences.
- **No logos or trade dress** of manufacturers (brief §11.2 (10)); referential name use only.
- **AI imagery** only for speculative concepts, always captioned and badged (§5.11); never on real profiles; IPTC digital source type and C2PA where feasible; generator terms checked before first use; no prompts naming living artists or trade marks (DNF I3, I7).
- **Diagrams** use the token palette, `text.*` inks, 1.5px strokes and the icon grid; they are SVG with `<title>`/`<desc>` and an adjacent text description.
- **Real-world reference photos inside concept views** carry the "Real-world reference photo" caption and a neutral border separated from the plum frame (extension spec §5).
- **Partner publications:** Springer Nature does not accept generative-AI images except narrowly; commission human-made images for academic outputs (extension spec I10).

### 6.5 Illustration style for the rest of the product

Line-based technical illustration (1.5px stroke, neutral ink, one accent from the semantic palette), isometric or orthographic; no mascots, no cute robots, no anthropomorphised "evil" robots, no sci-fi clichés (glowing red eyes). Empty-state and onboarding illustrations follow the same style.

---

## 7. Accessibility checklist (WCAG 2.2 AA, plus SC 2.3.3) [BINDING: DL43]

This checklist is the design-system Definition of Done for each component and page template. Component stories in Storybook carry an "A11y" tab with the relevant items; automated checks (axe-core in Storybook test-runner and Playwright) cover what can be automated, and manual checks cover the rest.

| Area | Requirement | WCAG SC | How the system meets it |
|---|---|---|---|
| Text alternatives | Images, icons, canvases have text alternatives | 1.1.1 | Alt text includes "fictional illustration" for concepts; canvas `aria-describedby`; icon-only buttons labelled |
| Structure | Headings, landmarks, lists and tables are semantic | 1.3.1, 2.4.6 | Template skeletons fix heading order (h1 page, h2 attribute) |
| Meaningful sequence | DOM order = reading order | 1.3.2 | Claim statement before chips; table twins before visuals |
| Sensory characteristics | Instructions don't rely on shape/colour/position | 1.3.3 | "Select Next", not "click the arrow on the right" |
| Orientation and reflow | Works portrait/landscape; reflow at 320px | 1.3.4, 1.4.10 | Mobile-first layouts; Compare switches to attribute-first |
| Input purpose | `autocomplete` on personal fields | 1.3.5 | Sign-up, settings |
| **Use of colour** | Colour never the only carrier | 1.4.1 | Every label = text + glyph + colour (§3.5); graph edges use line style |
| **Contrast (text)** | ≥ 4.5:1 / 3:1 large | 1.4.3 | Computed ratios §3.4–3.5; CI contrast test on tokens |
| Resize and spacing | 200% zoom; text-spacing overrides | 1.4.4, 1.4.12 | rem units; no fixed-height text containers |
| **Non-text contrast** | UI components and graphics ≥ 3:1 | 1.4.11 | `border.control` 3.71/3.67; focus ring 6.93/7.68; data-viz slots ≥ 3:1 (§3.10) |
| Content on hover/focus | Dismissible, hoverable, persistent tooltips | 1.4.13 | Radix/React Aria tooltip behaviour; Esc dismisses |
| Keyboard | Everything operable by keyboard; no traps | 2.1.1, 2.1.2 | Viewer keyboard map; dialogs trap and release correctly |
| Character key shortcuts | Single-key shortcuts can be turned off or only active on focus | 2.1.4 | Viewer keys only when canvas focused; Studio `j/k` can be disabled |
| Timing | No default timers; adjustable where used | 2.2.1 | Case Studies have no timer by default |
| Pause, stop, hide | Moving content > 5s controllable | 2.2.2 | Animations on request with Pause; no auto-play |
| Flashes | ≤ 3 flashes/s | 2.3.1 | Motion tokens; no flashing effects |
| Animation from interactions (AAA, adopted) | Motion can be disabled | 2.3.3 | Reduced-motion variants (§3.8); user setting wins |
| Skip link and titles | Bypass blocks; descriptive titles | 2.4.1, 2.4.2 | Skip link; `<title>` template "{page} · {productName}" |
| Focus order and visibility | Logical order; visible focus; **not obscured** | 2.4.3, 2.4.7, 2.4.11 | Focus ring token; `scroll-padding-top` for sticky header + fiction banner |
| Link purpose | Clear link text | 2.4.4 | "Sources (3) for 'payload 14 kg'" in accessible names |
| **Dragging movements** | Single-pointer alternative to drag | **2.5.7** | Viewer buttons; graph pan buttons; label-assignment without drag; Compare Prev/Next |
| **Target size** | ≥ 24 × 24 CSS px | **2.5.8** | Size tokens; hotspots 28px visual, 44px hit area on touch |
| Pointer gestures / cancellation | No path gestures required; up-event activation | 2.5.1, 2.5.2 | Pinch-zoom has +/− buttons |
| Label in name | Visible label inside accessible name | 2.5.3 | Lint rule in Storybook tests |
| Language | Page and part language set | 3.1.1, 3.1.2 | `lang` on `<html>`; `lang` on quoted foreign-language source spans |
| Consistent navigation and help | Same nav order; help in same place | 3.2.3, 3.2.6 | App shell; "Report an error" and Support links in consistent positions |
| Error identification and suggestions | Inline errors + summary | 3.3.1, 3.3.3 | Form pattern §5.24 |
| Redundant entry | Don't ask twice | 3.3.7 | Forms prefill known data |
| **Accessible authentication** | No cognitive tests | **3.3.8** | Magic link / one-time code (paste allowed); no passwords (#DL98); rate limits only at launch (#DL99) |
| Name, role, value; status messages | ARIA correct; live announcements | 4.1.2, 4.1.3 | View switch, filters, submissions announced politely |
| 3D-specific | Every hotspot has an HTML twin; 2D mode for every 3D view; no information only in canvas | (IA rules 1–3) | §5.13 |
| Forced colours | Labels, frames and focus survive Windows High Contrast | (good practice) | `forced-colors` styles; fiction frame fallback |
| Cognitive | Plain-language summaries; glossary links; no streaks or loss language | (good practice; COGA) | Templates and content rules |

**Testing cadence [Proposal].** Automated axe checks on every PR (Storybook + key routes); keyboard-only and screen-reader passes (NVDA + Firefox, VoiceOver + Safari iOS, TalkBack + Chrome) on every new template before release; an external accessibility audit and conformance report before institutional sale (DL43).

---

## 8. Internationalisation readiness

The MVP ships in **English (UK)**. The system is built so that more locales can be added without redesign.

| Area | Rule |
|---|---|
| Strings | All UI copy in ICU MessageFormat catalogues (`packages/ui/i18n/{locale}.json` for component strings; app strings in `apps/web/messages`) via `next-intl` [Proposal]. The product name, endorsement and D&N names are variables (§2A) |
| Label vocabularies | Maturity, evidence class, tier, valence, futures class, status and competency labels are **keyed enums** (e.g. `maturity.existing`) with translations; codes (IV, MD, RD, PR, UC, TRL) stay untranslated and are explained in the legend. "Dreams & Nightmares" and the fiction banner wording are translated only with editorial approval, because they carry policy meaning |
| Pluralisation and gender | ICU plural/select rules; no string concatenation ("12 claims: 2 independently verified…" is one message with plural arguments) |
| Dates and numbers | `Intl.DateTimeFormat` / `Intl.NumberFormat`; stamps keep ISO dates in all locales for precision, prose uses localised long dates |
| Layout direction | CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start`, `end`) throughout; `dir` attribute support; icons that imply direction (arrows, timeline) mirror in RTL; the autonomy timeline flips axis direction in RTL |
| Text expansion | Components tolerate +40% string length (German, French); chips wrap rather than truncate; no fixed-width buttons |
| Fonts | Inter covers Latin, Greek, Cyrillic; Noto Sans fallbacks for other scripts, loaded per locale |
| Images with text | Share cards and badges baked into images are generated per locale from templates; the fiction plate text is localised |
| Source quotes | Verbatim quotes stay in the source language with `lang` set; an editorial translation may appear below, labelled "Editorial translation" |
| Locale-specific legal copy | Age-screen wording, support signposting lists and consent text are per-jurisdiction content, not translations |

---

## 9. Tailwind theme mapping and `packages/ui` structure

### 9.1 Approach

- **Tokens are the source of truth**, as W3C DTCG JSON in `packages/ui/tokens/`. A build step (Style Dictionary [Proposal]) outputs: `tokens.css` (CSS custom properties for `:root` light and `[data-theme="dark"]` plus `@media (prefers-color-scheme: dark)` scopes), `tokens.ts` (typed map) and the Tailwind preset.
- **Tailwind maps semantic tokens to CSS variables**, so dark mode is a variable swap, not `dark:` class duplication in components. Tailwind v4's CSS-first `@theme` is used if the pinned version is v4 (versions are pinned at setup: brief §14); otherwise a JS preset with the same names.
- **Theme selection:** system default, with a user override stored in `user_profiles` settings and a `data-theme` attribute set server-side to avoid a flash. The user's choice wins both ways.

```css
/* packages/ui/src/styles/theme.css (specification, Tailwind v4 style) */
@import "tailwindcss";
@theme {
  --color-canvas: var(--ds-bg-canvas);
  --color-surface: var(--ds-bg-surface);
  --color-sunken: var(--ds-bg-sunken);
  --color-ink: var(--ds-text-primary);
  --color-ink-secondary: var(--ds-text-secondary);
  --color-ink-muted: var(--ds-text-muted);
  --color-accent: var(--ds-accent-default);
  --color-maturity-existing-fg: var(--ds-maturity-existing-fg);
  --color-maturity-existing-bg: var(--ds-maturity-existing-bg);
  /* …emerging, speculative, tier-*, valence-*, fiction-*, evidence-*, viz-1..4, viz-other */
  --radius-concept: 0px;
  --font-sans: "Inter", "Noto Sans", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
}
:root { --ds-bg-canvas: #F7F8FA; --ds-text-primary: #161B24; --ds-fiction-banner-bg: #6E2A6E; /* … */ }
:root[data-theme="dark"] { --ds-bg-canvas: #0F131A; --ds-text-primary: #E8ECF2; --ds-fiction-banner-bg: #3A1F3A; /* … */ }
@media (prefers-color-scheme: dark) {
  :root:where(:not([data-theme="light"])) { --ds-bg-canvas: #0F131A; /* … */ }
}
@media (prefers-reduced-motion: reduce) {
  :root:where(:not([data-motion="full"])) { --ds-motion-scale: 0; }
}
:root[data-motion="reduced"] { --ds-motion-scale: 0; }
```

- **Utility guardrails:** an ESLint plugin (`eslint-plugin-tailwindcss` config + custom rule) rejects raw palette classes (`bg-red-500`, `text-green-700`) and arbitrary hex values in app code; only semantic utilities (`bg-surface`, `text-ink-muted`, `bg-maturity-existing-bg`) are allowed.
- **Variants via `cva`** (class-variance-authority) [Proposal] for typed component variants; `tailwind-merge` for class composition.
- **The 3D viewer reads the same tokens** at runtime (`getComputedStyle` on the viewer root) for frame colours, the watermark plate and hotspot colours, so themes stay in sync inside WebGL overlays.

### 9.2 Package structure

```
packages/ui/
  tokens/
    primitives/color.json, typography.json, space.json, radius.json, elevation.json, motion.json, z.json
    semantic/color.json, labels.json            # maturity, evidence, tier, valence, fiction, status
    themes/light.json, dark.json
    brand.json                                  # productName etc. (mirrors brand.ts)
  scripts/
    build-tokens.ts                             # Style Dictionary → css / ts / tailwind preset
    validate-contrast.ts                        # fails CI if any declared pair < its threshold
    validate-palette.ts                         # CVD ΔE + contrast for viz slots (method §3.10)
  src/
    styles/theme.css, fonts.css
    tokens/brand.ts, motion.ts, index.ts
    primitives/        Button, IconButton, Link, Tabs, SegmentedControl, Dialog, Sheet, Drawer, Tooltip, Popover, Select, Checkbox, Radio, Switch, Toast, Skeleton, Table
    shell/             AppShell, TopNav, BottomNav, NavDrawer, Footer, SkipLink, EndorsementLockup, Wordmark
    labels/            MaturityBadge, EvidenceClassChip, ConfidenceChip, CapabilityStatusChip, AutonomyFlagChip, StatusChip, TierChip, ValenceChip, FictionBadge, PolicyFlagChip, LastVerifiedStamp, PolicyLevelNotice, NonAffiliationNotice, ScenarioNotice, LabelLegend
    evidence/          ClaimRow, CitationPanel, SourceCard, VerbatimQuote, ConflictPair, ProfileHeader, AttributeSection, AttributePanel, SpecificationsBlock, AutonomyTimeline, CompareTable
    futures/           ConceptShell, FictionBanner, LabelBar, PerspectiveTabs, DreamPanel, NightmarePanel, DualUsePanel, MitigationsBox, ElementTable, ExplanationPanel, ConceptImage, AiImageryCaption, AboutThisAsset, RealWorldReference
    viewer/            ViewerFrame, ModeSwitcher, ViewSwitch, HotspotMarker, HotspotList, HotspotPanel, NavButtons, AnimationControls, KeyframeStepper, FullscreenButton, TwoDToggle, ViewerFallback, CanvasWatermark (spec for viewer3d)
    learning/          StageCard, StepLog, DecisionOption, JustificationPicker, RubricFeedback, DimensionRollup, QuizItem, LabelAssignItem, LevelDisplay, NextLevelCriteria, BadgeMedallion, AchievementMedallion, ContentNote
    observatory/       MetricCard, CoverageCaption, StatusBoard, SparkLine, ChartTableToggle, GraphLegend, ConnectionsNode, ConnectionsEdge, GraphListView
    forms/             Field, ErrorSummary, DateOfBirthField, ConsentCheckbox, ReportErrorForm
    states/            EmptyState, ErrorState, OfflineBanner, LoadingState
    studio/            ReviewQueueTable, StateChip, DiffView, FieldDiff, ChecksPanel, SecondApprovalPanel, AssetRegisterRow
    share/             OgTemplates (profile, concept, article)   # used by app/opengraph-image routes
    i18n/              en-GB.json (component strings), keys.ts
    hooks/             useReducedMotion, useTheme, useAnnouncer
  stories/             one story file per component, incl. a11y and dark-theme stories
  tests/               unit (Vitest + Testing Library), a11y (axe), visual regression (Playwright screenshots)
```

**Dependencies and boundaries.**
- `packages/ui` depends on `packages/content-schema` **types only** (e.g. `MaturityLabel`, `EvidenceClass`, `ClassificationTier` enums) so components accept exactly the adopted vocabularies; it never fetches data.
- `packages/viewer3d` depends on `packages/ui/viewer` for chrome and tokens; `packages/ui` does not depend on three.js (keeps the core bundle small).
- `apps/web` composes templates from `packages/ui`; Studio components are tree-shaken from public bundles via a separate entry point (`@platform/ui/studio`; the package scope is neutral per D14/DL147 and does not change with the product name; see Decisions).
- Versioning: internal workspace package; changes to semantic tokens or label components need design-system lead review (CODEOWNERS).

### 9.3 Guarding the rules in CI [Proposal]

| Guard | Catches |
|---|---|
| Token contrast test | Any declared fg/bg pair falling below its threshold in either theme |
| Palette validator | Data-viz slot changes that break CVD or contrast targets |
| Lint: no literal product name | Hard-coded "RobotID" outside brand token files; any "DEFENDER" (former provisional name) in UI copy |
| Lint: no raw colours | Primitive palette classes or hex in app code |
| Lint: banned icon names | crosshair, target, skull, bomb, siren, etc. |
| Type check | Missing required slots (`NightmarePanel.mitigations`, `DreamPanel.whatCouldGoWrong`), numeric "score" props on robot components |
| Visual regression | Concept pages without `FictionBanner`; concept images without badge; viewer without watermark |
| axe + Playwright | Automatable WCAG failures on templates |

---

## Appendix A. Contrast method

Relative luminance L = 0.2126 R + 0.7152 G + 0.0722 B on linearised sRGB channels (c ≤ 0.04045 → c/12.92, else ((c + 0.055)/1.055)^2.4); contrast = (L1 + 0.05)/(L2 + 0.05). CVD simulation: Machado, Oliveira and Fernandes (2009) matrices at severity 1.0 applied in linear RGB, then OKLab distance × 100. The computation script used for this document lives in the session scratchpad; the `validate-contrast.ts` and `validate-palette.ts` CI scripts in §9.2 re-implement the same formulas so that every number in §3 is re-checked on each token change.

## Appendix B. Changelog

| Date | Change |
|---|---|
| 2026-12-10 | First Stage 1 draft: principles, voice, provisional identity, tokens with computed contrast, data-viz palette with computed CVD separation, components, imagery and 3D direction, accessibility checklist, i18n, Tailwind and package structure, decisions |
| 2026-12-10 | Revision 2.6: §5.24 sign-up screen described as one layer and a record (not the control that keeps children out); entered date never stored; analytics opt-out, erasure request and DP complaint form patterns added (#DL162–#DL165) |
| 2026-12-10 | Revision 2.7: product name token set to "RobotID" (DL168, subject to clearance); `productNameStatus` gains `pending-clearance`; typeset wordmark set as "RobotID" (no logo until clearance); `no-literal-product-name` lint now forbids hard-coded "RobotID" outside the token and the former provisional name "DEFENDER" in UI copy; package scope stays neutral (D14/DL147), GitHub repository `IkarusAILabs/RobotID` |

---

## Decisions requiring approval

> **Approved 2026-12-10 (revision 2.5).** The client accepted every recommendation in this section ("Accept recommendations"). Each item is consolidated in [README.md](README.md) §3 and recorded in decision_log.md (internal) as #DL(90 + n) for README decision n.

| # | Decision | Recommendation | Why it matters | Owner |
|---|---|---|---|---|
| D1 | **Core palette and semantic hue assignments**: calibration blue for interaction; teal = Existing/real foundation; amber "dawn" = Dream; indigo "dusk" = Nightmare; plum = fiction; red/green only for system states | Approve as specified (§3) | Locks the "no alarm, never colour-only" grammar across product and marketing | Client + design-system lead |
| D2 | **Dawn/dusk metaphor and glyphs for Dream/Nightmare/Mixed** (sunrise, crescent, split disc) | Approve | Visual identity of Dreams & Nightmares without red/green or horror tropes (DNF B3; C53) | Client (module owner) |
| D3 | **Speculative-concept frame**: plum 45° hatch, square corners, sticky banner, in-canvas opaque plate + 6% diagonal watermark, burned into share cards | Approve; confirm the minimum plate size on OG images (≥ 6% area) | Implements DL76 persistently; must be screenshot-proof | Client; editorial lead |
| D4 | **AI-imagery label wording.** DL79 adopted "AI-generated illustration — speculative concept" as the visible label; the extension spec I2 caption includes "(artist's concept)"; the coordinator brief for this document used "artist's concept — AI-generated illustration" | Keep the DL79 wording for the on-image badge (short form) and the I2 pattern for the caption (long form, includes "artist's concept"); use "Artist's concept — speculative" for human-made art. Do not introduce a third wording | One consistent, approved string across UI, share cards and C2PA assertions; counsel may refine for EU Art. 50 (C48) | Editorial lead; counsel |
| D5 | **Typefaces**: Inter + IBM Plex Mono (+ Noto Sans fallback), self-hosted | Approve, subject to a licence check of the exact font files | Identity and i18n coverage; no third-party font requests | Design-system lead |
| D6 | **Typeset wordmark ("RobotID"); no logo mark until name clearance** | Approve (DL142); wordmark text updated to "RobotID" by DL168 | Avoids sunk cost and trade-mark exposure while "RobotID" awaits clearance (DL56, DL60, DL168) | Client |
| D7 | **Endorsement lock-up rules** ("an Ikarus AI Labs initiative": placement, scale, exclusions near concept imagery) | Approve; confirm once DL57 legal-entity question is answered | Brand and advertising-code compliance (concept images must not imply Ikarus builds the device) | Client; counsel |
| D8 | **Mobile navigation split**: bottom bar Home · Universe · D&N · Academy · Profile; Case Studies and Observatory in the drawer | **Approved 2026-12-10 (#DL129)**; test the alternative (Case Studies in the bar, Profile in the header) in the Stage 3 usability test | Five-slot limit on mobile; which two areas are one tap further away | Product owner |
| D9 | **Data-viz categorical palette** (navy, ochre, teal, violet + hatched slate "Other"), capped at 4 categories | Approve; any 5th category folds to Other or facets | Validated CVD-safe in both themes; Observatory and Connections fit in four | Design-system lead |
| D10 | **Medallion shapes**: circle for core badges, rounded hexagon with twilight ring for special achievements | Approve | Keeps DL82 separation visible without colour | Product owner |
| D11 | **Headless primitive library**: Radix UI primitives vs React Aria | Choose in an ADR (see [adr/](adr/)); recommendation: React Aria for the viewer and complex widgets (strong keyboard and i18n support), or Radix throughout if team familiarity dominates | Accessibility behaviour and RTL support depend on it | Tech lead |
| D12 | **Content-note behaviour**: no permanent "don't show again" for gate notes; session-only memory | Approve, or allow a per-user setting after safeguarding-adviser review | Balance between respect for adult choice and C57 guidance | Editorial lead; safeguarding adviser |
| D13 | **Default theme and auto-rotate**: system theme default; 3D auto-rotate off everywhere (not only under reduced motion) | Approve | Calm defaults; battery; WCAG 2.2.2 | Product owner |
| D14 | **Package scope name** (originally `@defender/ui`) | Use a neutral internal scope (e.g. `@platform/ui`) to avoid a rename later. Approved (DL147); kept after the RobotID name choice (no `@robotid/*`); the GitHub repository will be `IkarusAILabs/RobotID` | Rename cost (§2A.4) | Tech lead |
| D15 | **Translation of policy-bearing labels** ("SPECULATIVE CONCEPT — FICTIONAL", "Dreams & Nightmares") in future locales | Require editorial and counsel approval per locale; DL59 (D&N as a trade mark) still open | Labels carry legal and policy meaning | Client; counsel |
