# ADR-018: A robotics marketplace, limited to listings and enquiries, behind a switch

**Date:** 2026-12-31 · **Status:** Accepted by the owner on 2026-12-31. Replaces [ADR-011](ADR-011-no-u2u-leaderboards-ai-chat.md) in part
**Related:** ADR-004, ADR-011, ADR-015, [ADR-019](ADR-019-marketplace-schema-and-company-roles.md), [ADR-020](ADR-020-supplier-assurance-model.md)

## Context
- RobotID is to become a place where robotics developers present solutions and businesses find and contact them. Until now only staff could add content.
- ADR-011 rules out every feature that shows one user's content to another. A supplier's listing and a buyer's enquiry are such features.
- ADR-011 also lists what has to happen **before such a feature is built**: a new decision record, counsel review, an illegal-content risk assessment, a children's access assessment, a check against the under-16 regulations and the Digital Services Act, and a re-run of the impact assessments.

## Decision
1. **Two exceptions to ADR-011, and no others:** company listings, and enquiries from a signed-in buyer to one company. Forums, comments, chat, message threads, leaderboards and learner profiles stay ruled out.
2. **The order changes, the list does not.** The features are built first and kept switched off. Everything ADR-011 lists is due **before anyone outside the team can use them**, including invited pilot companies.
3. **The switch is `marketplace_mode`** in `editorial.policy_parameters`. The database enforces it, because the API can be called without the website.

   | Mode | Public pages | Company workspace |
   |---|---|---|
   | `off` (default, and used if the setting is missing) | None | Closed to everyone |
   | `preview` | Not indexed; staff and company members only | People an admin has invited, and members of their companies |
   | `on` | Everyone | Open, subject to `registration_mode` |

   Until the marketplace is ready to open, the function that changes the mode refuses `on`.
4. **The published robot profiles do not become listings.** Their makers did not submit them. They stay at `/universe` as an editorial reference.
5. **Buyers enquire, suppliers answer from their own email.** There is no message thread.
6. **Evidence files are not public.** Pages show a document's details and status.
7. **Adults only stays.** The age screen, ADR-015 and registration by invitation do not change.

## Consequences
- **Positive:** the work can be tested in small steps without anybody outside the team seeing it. Setting the mode to `off` hides everything at once and loses no data.
- **Negative:** the switch is one setting, so an admin could open the preview before the assessments are done. Since [ADR-023](ADR-023-marketplace-safeguards.md), opening it for anyone outside the team needs each of them confirmed and recorded.
- The scope record in ADR-011 describes the service **while the switch is off**. It has to be written again before the mode changes.

## Alternatives considered
- **A separate product and database:** cleaner separation, but it would copy sign-in, the age screen, data rights and the checks.
- **An environment variable:** easy to set, but only the website would respect it.
