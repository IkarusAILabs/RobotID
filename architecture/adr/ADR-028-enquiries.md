# ADR-028: Enquiries from buyers

**Date:** 2027-01-01 · **Status:** Proposed. Takes effect when the owner merges it
**Related:** [ADR-018](ADR-018-marketplace-scope-and-switch.md), [ADR-019](ADR-019-marketplace-schema-and-company-roles.md), [ADR-023](ADR-023-marketplace-safeguards.md), [ADR-024](ADR-024-objecting-to-a-decision.md)

## Context
- A listing is of little use if a buyer cannot reach the company. ADR-018 allows one thing for that: an enquiry from a signed-in buyer to one company, with no conversation here.
- An enquiry holds a name, an address, and plans that competitors would like to read. It is the most sensitive text in the marketplace.
- No email provider has been chosen, so the site cannot tell a company that an enquiry has arrived.

## Decision
**Sending**
- Whoever may read listings can write to the company of a published one. Needed: a name, a country, the problem. Optional: organisation, place, requirements, quantity, date, budget.
- The reply address is the confirmed sign-in address. The form cannot change it, so nobody can write in another person's name.
- The buyer ticks a box that names the company and says what it gets. We store which wording it was (`enquiry-1`). If the listing names another company by the time the form arrives, nothing is sent.
- Limits: one unanswered enquiry for each listing, five a day for a buyer, thirty a day for a company, three hundred a day for the site. Nobody can write to their own company.

**Reading**
- Owners and admins of that company read it. Contributors do not, because they need not know who the customers are.
- **Our staff cannot read enquiries, admins included.** If the company reports one, a moderator who neither belongs to the company nor sent it can read that one until the report is answered. They do not see the address. Each reading is logged, and the company's history says that it happened. The form tells the buyer that this is possible. Nobody tells them that it has happened, and no member of staff can look it up on the site.
- The log records that a state changed and who changed it. It never records who sent an enquiry, or what it says.

**What became of it**
- The company says: replied, goes further, or does not go further. The buyer sees the same. We do not check it and count nothing in public.

**Ending**
- The buyer can take an enquiry back at any time, also while the marketplace is off: the page then stays open for whoever has one. What was written is deleted at once, or with our answer if a report about it is open. A bare row stays, so that taking back does not get around the limits.
- Erasing the buyer's account deletes their enquiries. Deleting the company leaves the buyer's own copy with the buyer.
- Proposed period: 12 months from the day it was sent. Nobody has approved it, and the clean-up is off.

**No email yet**
- The workspace shows the number of new enquiries. The form and the workspace say that no email is sent. An outbox without a sender would only hold personal data for nothing, so it comes with the provider (MKT-29).

## Consequences
- **Positive:** who may read an enquiry is decided in the database and tested for each role. We hold nothing that we do not need in order to pass it on.
- **Negative, and known:**
  - Without email a company can miss an enquiry. This has to be solved before the marketplace opens.
  - Reading enquiries does not need the authenticator app. Changing roles does.
  - We do not log when a member of the company opens an enquiry, only when they change its state.
  - What a company has copied or received by email is out of our reach. The form says so.
  - Somebody with several accounts could use up a company's thirty for a day.
- **Before anyone outside the team uses it, with advice:** whether agreement is the right ground for passing details on, what we and the company are each responsible for, and the wording of the box. The privacy notice has to name enquiries.

## Alternatives considered
- **Showing the company's address on the listing:** simple, but it invites collecting addresses, and the buyer would have no record here.
- **Messages on the site:** ruled out by ADR-018.
- **Letting staff read everything, to help:** it would put every buyer's plans within reach of people who do not need them.
