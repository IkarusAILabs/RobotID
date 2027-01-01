# ADR-015: 18+ age screen, sign-in method and anonymous-session model

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5); **amended 2026-12-10 (revision 2.6, #DL162, #DL163, #DL165)** · age-screen / LTBA approach subject to counsel review (EXT-07, #DL103; counsel questions 1–2); sign-in method approved (#DL98)
**Related:** [architecture_overview.md](../architecture_overview.md) §7.7, §8, §9.3, §10 · ADR-004, ADR-011

## Context
- Adults-only MVP: 18+ terms and a **neutral date-of-birth age screen** as one layer (no cut-off hint), a documented LTBA assessment in the DPIA, child-signal monitoring and an underage-removal process (brief §5.1; #DL08; under18_requirements.md (internal) B1, B5, B6).
- Self-declaration "will not be sufficient to demonstrate that children cannot access your service" (ICO LTBA guidance); the ICO–Ofcom joint statement (25 Mar 2026) says a service that sets a minimum age "should use an effective age gate", and that where age certainty does not match the risk "you must apply the Children's code standards to all users". The ICO Age Assurance Opinion still allows self-declaration where processing "presents minimal information processing risks to children" (under18 B1, B5; Revision 2.6). under18 B1 also notes that gates must not give access to any part of the adult service before age assurance where children are likely to access it.
- The brief (§14), the IA and under18 B11 allow **Supabase anonymous sign-in** for interim progress. RLS must check `is_anonymous`, and session pages must not be cached ([Supabase anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous), accessed 2026-12-10).
- WCAG 2.2 SC 3.3.8 forbids cognitive tests at sign-in. Supabase offers invisible hCaptcha/Turnstile for anonymous sign-ins (technical_feasibility).
- These inputs are in tension: anonymous sessions vs "age screen first".

## Decision
- **Role of the screen (Revision 2.6, #DL162).** The neutral DOB screen is **one layer and a record, not the control that keeps children out**. Self-declaration cannot stop a determined child, so the adults-only position rests on the three records below plus monitoring, with the screen as supporting evidence.
- **Reading published content needs no session at all.** Anonymous visitors receive cached public pages with no Auth call.
- **The neutral DOB screen precedes any session creation** [Stage 1 reconciliation — proposed]: before sign-up, before an anonymous session is created to hold interim progress, and for **staff accounts too** (invitees complete the same screen before their account row is created; no exemption).
  - The outcome is computed server-side.
  - **The DOB is never stored.** Stored: outcome only, with screen version, terms version and timestamp, in `account.age_screen_records`, linked from `account.users.age_screen_id` (NOT NULL) for anonymous, permanent and staff accounts ([database_design.md](../database_design.md) §7.1).
  - An underage outcome creates no session and shows a neutral message; a short-lived signed cookie discourages immediate retry [Proposal]. *As built: an unsigned cookie holding the number 1, checked by the page and the form ([limits](../../docs/compliance/age-screen.md)).*
- **Anonymous progress** converts to a permanent account by linking an email identity. Unconverted anonymous data is purged after 30 days [Proposal].
- **Learner sign-in: email OTP / magic link** only (no passwords). **Approved 2026-12-10 (#DL98):** UJ-6's email/password proposal was not adopted; `/auth/reset` is not built; passkeys later. **Staff: TOTP MFA mandatory.**
- **Bot protection:** rate limits first; invisible CAPTCHA only on `/auth/*` if abuse appears (it adds a third-party origin) [Decision A9].
- Child-signal metrics are computed as aggregates (`ops.child_use_signals`) and feed the LTBA review; an admin removal flow (`ops.remove_underage_account()`, which deletes the Auth row at once per ADR-016) writes an `ops.underage_account_removals` row without identifiers.
- Schema leaves room for a future `age_assurance_provider_ref` if counsel or child signals require stronger age assurance (under18 B9).
- **Accounts identified as underage are deleted immediately, with no grace window** (#DL165): `ops.remove_underage_account()` erases at once; the 14-day self-service grace window never applies to them.
- **Retry token (Revision 2.6, #DL163).** The 24-hour retry block uses a browser-stored token (#DL119). Its PECR basis, Sch. A1 para. 4 ("strictly necessary") or consent, is a counsel question; until answered, the privacy notice discloses it and it holds no identifier.

### LTBA, risk assessment and defaults recorded with this ADR (Revision 2.6, #DL162)
These three records go into the DPIA (POL-07) and are kept with this ADR. They are what the adults-only position rests on.

**(a) LTBA assessment.** A documented, dated decision on whether children are likely to access RobotID, using the ICO test: likely if **"more than a de minimis or insignificant number of children"** access it in reality (no numerical threshold; terms barring under-18s do not settle it). Inputs: the ICO factors (content, design and features that appeal to children, including gamification and incentives; marketing; similar services), the justification for progression and badges (B4), market and audience evidence, and the child-use signals (`ops.child_use_signals`: failed screens, underage complaints, school-hours and holiday usage patterns, support contacts, removals). Reviewed at least every six months [Proposal] and whenever a signal threshold or a feature change triggers it.

**(b) Low-risk processing assessment.** A DPIA section showing that processing presents minimal risk to children if some do access the service: no user-to-user features (ADR-011), no leaderboards or public profiles, no AI chat, no profiling or behavioural personalisation, no advertising or third-party trackers, no geolocation, minimal data (no name, no DOB, email only for sign-in; anonymous reading needs no session).

**(c) Children's Code-conformant defaults for all users.** The MVP applies these Code standards to **every** user, whatever their age:

| Code standard | How RobotID applies it to all users |
|---|---|
| 1 Best interests of the child | Design reviews consider a child who passes the screen; no engagement-maximising features |
| 2 Data protection impact assessments | DPIA with (a) and (b) before launch (POL-07) |
| 4 Transparency | Plain-language privacy notice, layered; analytics disclosure (#DL163); complaints route (#DL164) |
| 5 Detrimental use of data | No streak-loss messaging, no time-pressure nudges, calm in-app award notices only (UJ-13) |
| 6 Policies and community standards | Published policies are followed and enforced (trust pages) |
| 7 Default settings | High-privacy defaults: optional processing (reminders, learning-gain study) off by default; nothing public by default |
| 8 Data minimisation | Outcome-only age record; no DOB; email only for sign-in; aggregate analytics |
| 9 Data sharing | No disclosure except to processors |
| 10 Geolocation | Not collected (IP truncated at ingest) |
| 12 Profiling | Off: no behavioural profiling or personalisation by default |
| 13 Nudge techniques | No nudges to lower privacy settings or prolong use |
| 15 Online tools | Export, delete, analytics opt-out and complaint tools easy to find in `/profile` and `/privacy` |

Standards 3 (age-appropriate application), 11 (parental controls) and 14 (connected toys and devices) are not engaged while the Code is applied to all users and there are no child accounts or devices; they are revisited if Gate A opens.

**Escalation rule.** Move to age assurance beyond self-declaration (an ACCS / ISO/IEC 27566-1-certified method, proportionate to the risk) **before launch of the change** if: (i) child-use signals cross the documented threshold or the LTBA review finds children "likely" to access; or (ii) any higher-risk feature is proposed: user-to-user features, AI chat or tutor, leaderboards or public profiles, behavioural profiling or personalised recommendations (under18 B9; ADR-011, #DL166).


## Consequences
- **Positive:** consistent "screen before any session" story for the LTBA record; minimal data held; no cached-session leakage for readers; the adults-only position does not depend on self-declaration working (Revision 2.6).
- **Negative:** a small extra step before anonymous progress; counsel may still require stronger assurance (#DL61; counsel question 1); OTP depends on email deliverability; Code-conformant defaults constrain future engagement features for adults too.

## Alternatives considered
- **Anonymous sessions for every visitor:** maximises progress capture, but sessions before the age screen weaken the LTBA position and complicate caching; rejected.
- **No anonymous sessions at all:** simplest; acceptable fallback if counsel prefers (feature matrix lists anonymous progress as "S").
- **Storing the full DOB:** more evidence, more personal data; rejected by default.
- **Passwords:** extra risk and SC 3.3.8 considerations; rejected.

## Links
revised_product_brief.md (internal) §5.1, §14 · under18_requirements.md (internal) · information_architecture.md (internal) (sitemap notes) · decision_log.md (internal) #DL08, #DL61, #DL103, #DL162, #DL163, #DL165
