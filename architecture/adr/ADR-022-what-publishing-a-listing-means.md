# ADR-022: What we check before a listing is published, and what we do not

**Date:** 2027-01-01 · **Status:** Accepted with increment 3
**Related:** [ADR-018](ADR-018-marketplace-scope-and-switch.md), [ADR-019](ADR-019-marketplace-schema-and-company-roles.md), [ADR-020](ADR-020-supplier-assurance-model.md), [ADR-021](ADR-021-solutions-drafts-and-locked-copies.md)

## Context
- A published page can look as if RobotID stands behind what it says. We cannot test robots, and we do not want to imply that we did.
- Buyers still need some protection: that the company exists, and that nobody changed the text after it was checked.

## Decision
- **Submitting locks a copy.** An admin or owner of the company submits what they have just read, and confirms a statement whose version is recorded. `marketplace.solution_versions` stores the solution and the public part of the company profile. A trigger refuses every change to it, and every step back in its state.
- **The draft stays separate.** It can change while a copy waits or is published. Staff cannot read drafts.
- **A moderator makes two checks:**
  1. **The company is in a register.** They look it up themselves and write down where. The check counts only while the name, legal name, number and country are unchanged.
  2. **The required parts are filled in, and the listing is understandable and not misleading.** They publish it, or ask for changes with reasons from a list and a message.
- **The page says so.** It states that everything on it comes from the company and that we have not tested the product, where and when we found the company, and which topics we do not ask about yet. There is no badge, score or "verified" label.
- **Who moderates:** staff with the capability `marketplace_moderation`, with an authenticator app, never for a company they belong to or for something they submitted themselves. Being an admin is not enough.
- **The end of a listing:** the company withdraws it, or a moderator removes it with reasons. Both work at once, and withdrawing also takes back a version that is waiting. The address stays and says that the listing was withdrawn; only the company learns who did it and why. Our staff are not named to it.
- **The address** is made from the company's and the solution's names when it is first published, and then never changes.
- **Who reads listings in `preview`:** members of companies, and staff who moderate, review evidence or are admins. In `on`, signed-in readers only, until a later decision opens them to visitors and search engines.

## Consequences
- **Positive:** what a buyer reads is what was checked, and a dispute can be settled from the copy.
- **Negative:** a typing mistake needs a new submission and a new check. Checking depends on people, and nothing tells a company that it has an answer until the site can send messages.
- **Before the preview opens to anyone outside the team:** the assessments in ADR-018. Reports came with [ADR-023](ADR-023-marketplace-safeguards.md), and objections to a decision with [ADR-024](ADR-024-objecting-to-a-decision.md).
- **Not settled:** a company can delete a solution whose listing was withdrawn or removed, and its copies and our reasons go with it. The log keeps that it was removed, and when. [ADR-024](ADR-024-objecting-to-a-decision.md) proposes how long the others are kept.
- Withdrawing or deleting hands over files that nothing uses any more. Those of versions that were replaced or removed stay until an admin deletes files left behind (ADR-021).

## Alternatives considered
- **Publishing at once and checking later:** faster, but a buyer could read something that nobody has looked at.
- **Calling a company "verified":** short, but readers take it to cover the product.
- **Two moderators for each listing:** safer, but there are too few staff. It can be added for a later assurance step.
