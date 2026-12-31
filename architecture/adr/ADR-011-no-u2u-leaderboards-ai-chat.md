# ADR-011: No user-to-user features, leaderboards or AI chat in the MVP, enforced architecturally

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5); **scope record added 2026-12-10 (revision 2.6, #DL166)** · **replaced in part by [ADR-018](ADR-018-marketplace-scope-and-switch.md) on 2026-12-31**: company listings and enquiries may be built, switched off. Everything else below stands
**Related:** [architecture_overview.md](../architecture_overview.md) §8.4, §9.3 · ADR-004, ADR-015

## Context
- No comments, forums, chat, shared content or public profiles (#DL09). No open-ended AI chat or tutor (#DL10). Leaderboards are removed from the MVP (#DL12).
- Any user-to-user feature would bring Online Safety Act scope and a children's access assessment (under18_requirements.md (internal) B7; concerns C07–C09). Under OSA s.3 a service is user-to-user if users can generate or share content that other users may encounter; the functionality alone is enough (verified in the Revision 2.6 re-run).
- Gamification is a child-appeal factor in the LTBA assessment under ICO guidance (B4).

## Decision
- **Data model:** no table, view or RPC returns one learner's content to another learner. `learning.*` and `account.*` RLS is owner-only. There is no `username`, `avatar`, `bio` or public profile URL. `leaderboard_entries` is not created.
- **Error reports and corrections:** reports go privately to editors. The public corrections log contains editor-written text only.
- **Private notes and saved items** are owner-only (not U2U, per IA Profile).
- **AI:** no learner-facing LLM endpoint exists. The only LLM integration is inside the Research Engine runtime, which has no learner data access (ADR-005).
- **Enforcement:**
  - pgTAP cross-user visibility tests for every `learning.*` and `account.*` table;
  - schema lint rejecting public-profile and leaderboard-style columns in `learning.*` or `account.*` without an ADR override;
  - a dependency deny-list for chat, comment and social SDKs;
  - CSP with no third-party script origins.

## Regulatory scope record (Revision 2.6, #DL166)
- With no functionality that lets one user's content be encountered by another, RobotID is:
  - **outside the Online Safety Act** (s.3), so no illegal-content risk assessment or children's access assessment is due;
  - **outside the draft UK under-16 social-media regulations** (duties from 26 May 2027), which cover U2U services only and exempt services whose primary function is supporting education;
  - **not a DSA "online platform"**, so DSA Art. 28 does not apply (and Art. 19 would exclude a micro or small enterprise in any case).
- **Re-assessment trigger.** Any proposal for U2U functionality (comments, forums, peer chat, shared notes or projects, public profiles, leaderboards with user-chosen names) or a learner-facing AI chat or tutor needs, **before it is built**: a new ADR; counsel review; the OSA illegal-content risk assessment and a **children's access assessment within three months** of the feature being available to UK users, with the outcome recorded whatever it is; a children's risk assessment and Protection of Children Codes measures if children can access; a check against the under-16 regulations and the DSA; a re-run of the LTBA and DPIA; and the ADR-015 escalation to stronger age assurance. AI features also use the DfE generative-AI product safety standards as the benchmark (under18 A9).

## Consequences
- **Positive:** the service stays outside U2U scope by construction; smaller privacy surface; simpler DPIA.
- **Negative:** reintroducing any of these later needs a new ADR, counsel review (#DL13), the re-assessment above (#DL166), and possibly HEAA age assurance (under18 B9).

## Alternatives considered
- **Opt-in pseudonymous leaderboard:** deferred to post-MVP subject to counsel (#DL12).
- **Grounded AI tutor:** deferred; conditions recorded in #DL11.

## Links
decision_log.md (internal) #DL09–#DL13, #DL166 · information_architecture.md (internal) ("What is intentionally absent") · under18_requirements.md (internal)
