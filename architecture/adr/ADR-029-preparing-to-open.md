# ADR-029: Preparing to open to everyone

**Date:** 2027-01-01 · **Status:** Accepted with increment 8. Merging it did not open the marketplace
**Related:** [ADR-018](ADR-018-marketplace-scope-and-switch.md), [ADR-023](ADR-023-marketplace-safeguards.md), [ADR-027](ADR-027-search-and-comparison.md), [ADR-028](ADR-028-enquiries.md)

## Context
- ADR-018 says that everyone reads listings once the switch is on. So far the database still asked for an account, there was no page for an industry, and search engines were kept out.
- The home page and the menu are about our robot profiles and the Academy. The specification wants them to be about finding a solution.
- None of the advice, assessments and decisions that opening needs is there yet.

## Decision
**Opening stays impossible from the site.** The function that changes the mode still refuses `on`. A later, small migration lifts that, and only when the list below is done.

**When it is on**
- Visitors without an account read published listings, the search, the comparison, industries, the page about labels, and the pictures of published listings. Writing to a company needs an account. Since [ADR-030](ADR-030-visitors-reports-and-search-limits.md), reporting does not.
- The home page starts with the buyer's problem. The menu has solutions, industries, trust, market intelligence (today's Observatory) and a page for developers. What was in the menu before moves to the footer. **No address changes and nothing is deleted.**
- Search engines may list published solutions and the industries that have one. Searches, comparisons and forms stay out.
- A shared link shows a picture with the name, the company, the development stage, and the words "Stated by the company. Not tested or certified by us."
- The data for search engines names the company as the author of the text. It has no price and no rating, because these would read as an offer or as our opinion.

**When it is off or a preview**, all of this is as before. If the setting cannot be read, the site behaves as if it were off.

**Delay:** whoever asks for a listing gets today's answer. The home page, menu, sitemap and `robots.txt` are kept for everybody. They are renewed at once when something is published, hidden or switched on the site. Otherwise the first visit after five minutes starts the renewal, and still gets the old copy. So whoever changes the mode with a migration has to restart the website or make one change in the Studio. Pictures for shared links are not kept by us, but other services keep their own copies.

## Before it opens
An admin sees what can be counted at `/studio/admin/marketplace`. The whole list:

| What | Who |
|---|---|
| Everything ADR-018 lists: the new scope record, legal review, risk and impact assessments, notices | The owner, with advice |
| Terms for listings, acceptable use, privacy notice and sponsorship rules that cover the marketplace | The owner, with advice |
| Legal ground and wording for passing a buyer's details on (ADR-028) | The owner, with advice |
| An email provider, so that companies learn about enquiries | The owner |
| The website is built from the `live` branch, so that nothing is public before its tests pass | The owner |
| Retention periods approved | The owner |
| Two admins, two moderators, two evidence reviewers | The owner |
| Registration open to buyers | The owner |
| A way to report a listing without an account, limits on searches by visitors, and a measurement with many listings | Built with [ADR-030](ADR-030-visitors-reports-and-search-limits.md), not yet tried on the live site |
| The hosting passes on the visitor's network address, on which those limits rest | It passes one on. To be checked on the live site: a claimed address is not believed, and two networks are counted apart |
| About and Methods say what the marketplace is | Drafted, and shown only once it is open. The owner approves `aboutOpen` and `methodsOpen` in `apps/web/lib/policies.ts` |
| The notices say what the marketplace is | [Drafts for an adviser](../../docs/compliance/marketplace-notices/README.md). Not approved |
| Enough listings. Proposed: 10, from 5 companies | The owner decides the number |

## Consequences
- **Positive:** opening becomes one small change that has been tested before, and switching off brings the old site back at once.
- **Negative:** there are two home pages and two menus until the marketplace has opened for good.
- Every page now asks for the setting once in five minutes while it is being renewed. Pages that never changed between releases are renewed as well.
- While it is closed, a visitor who asks for a listing now costs one or two questions to the database, where the website used to answer alone.
- There is no directory of companies, although the specification's menu has "Developers and suppliers". That needs a page for each company first.

## Alternatives considered
- **Letting an admin switch it on once the numbers are right:** numbers cannot show that the advice has been taken.
- **A setting at build time:** the site and the database could then disagree, and switching off would take a release.
- **Listings only for people with an account, also after opening:** buyers would not find them, and ADR-018 decided otherwise.
