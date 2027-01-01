# ADR-026: How price, capacity, terms and openness are stated

**Date:** 2027-01-01 · **Status:** Proposed. Takes effect when the owner merges it
**Related:** [ADR-021](ADR-021-solutions-drafts-and-locked-copies.md), [ADR-022](ADR-022-what-publishing-a-listing-means.md), [ADR-025](ADR-025-evidence-and-its-review.md)

## Context
- A buyer wants to know what a solution roughly costs, when it can be there, how many can be made, and who repairs it. Until now a listing said that we do not ask.
- Prices and delivery times change often. A listing is a locked copy that a moderator reads first (ADR-022), so each new price would wait for a person, and an old one would stay in public meanwhile.
- A plan is easily read as a fact, and a price as an offer.

## Decision
**Numbers change at any time**
- Price, smallest order, delivery time and output are numbers and choices from a list, never free text. An admin or owner of the company changes them. A published page shows the newest at once, without a check by us.
- They are not part of the locked copy, and the page says so. Moderators see them, and can ask for changes or remove a listing that misleads.
- Each save adds a dated row to `marketplace.commercial_offers` or `marketplace.production_declarations`. Nothing is overwritten. The log says who saved it. The page shows the day, and says when it is more than a year ago.
- Saving the same numbers again confirms them. A solution takes twenty changes of each kind a day.

**What the numbers mean**
- A price needs a currency and how the product is sold, because "900" means nothing without them. It is always without tax and shown as "about". "On request", "not disclosed" and "not provided" are three different things.
- Output has three answers that are never added up or merged: possible now, the highest reached, and planned. What was reached needs its day, today at the latest. A plan needs a later day, and once that day is over the page says that nobody has confirmed it.
- The page says what the development stage means for a buyer: a concept or prototype cannot be ordered yet, and its output is an expectation.
- Nothing is an offer or a promise of delivery, and the page says that too.

**Words go through the copy**
- What the price covers, adaptation, warranty, maintenance, spare parts, support, where it is made and sold, and a page where a buyer can ask are part of the draft. They are published with the next version we have read.
- We ask for a page and not for a person's address. Enquiries come with a later increment.

**Openness**
- Hardware design, firmware and software each have their own answer: open, partly open, not open, not disclosed, not applicable.
- "Open" needs the name of a licence and an address for the source. It means that others may use, change and pass it on, also commercially. Anything narrower is "partly open" and has to say what is open.
- Openness is part of the copy. The page says that open does not mean safer or better.
- The list of software components (SBOM) and third-party components stay cybersecurity topics (ADR-025). They are not asked twice.

**No label**
- None of this has a label from ADR-020. Only the company states it, and the page and `/trust` say so.
- None of it is required to submit a listing. What is missing is shown as not provided.

The description of a solution is now format 3. Copies in formats 1 and 2 stay readable and say that these questions were not asked then.

## Consequences
- **Positive:** no outdated price because a check is waiting, and every earlier number can be followed up.
- **Negative, and known:**
  - A company can publish a misleading number before anyone at RobotID sees it. Readers can report it. Nobody is alerted to a change.
  - Companies cannot support a price or an output with a document yet.
  - Companies and moderators see only the newest numbers. Earlier ones are in the database.
  - We do not open the address of a source or read its licence. Whether a licence is open is the company's word.
- **Not settled:** the wording that the numbers are not an offer needs advice before the marketplace opens.

## Alternatives considered
- **Prices in the locked copy:** everything would be read first, but prices would be wrong for as long as a check takes, and moderators would read the same listing again for one number.
- **Requiring a price:** more useful pages, but companies would invent one.
- **Reading licence and last release from the repository:** more reliable, and planned for later (MKT-36). It needs requests to other companies' servers.
