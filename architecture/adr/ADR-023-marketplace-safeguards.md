# ADR-023: What protects people before outsiders use the marketplace

**Date:** 2027-01-01 · **Status:** Proposed. Takes effect when the owner merges it
**Related:** [ADR-018](ADR-018-marketplace-scope-and-switch.md), [ADR-019](ADR-019-marketplace-schema-and-company-roles.md), [ADR-021](ADR-021-solutions-drafts-and-locked-copies.md), [ADR-022](ADR-022-what-publishing-a-listing-means.md)

## Context
- ADR-018 wants its assessments done before anyone outside the team uses the marketplace. Until now one admin could open the preview without them, and only a sentence on the page said otherwise.
- There was no way to report a listing or to stop one company. An erased person's address could stay as a company's contact address. An image sent straight to the store could keep the place it was taken.

## Decision
- **Opening the preview needs a recorded decision**, in `marketplace.preview_decisions`:

  | For | Who can be invited | What has to be confirmed |
  |---|---|---|
  | `team` | Addresses of accounts with a staff role. Refused while an outsider is a member or invited | Nothing |
  | `pilot` | Anyone | All nine items from ADR-018, and who decided and where the documents are |

  The record shows what an admin said. **It does not prove that an assessment exists or is right**, and it closes no release gate.
- **An admin can suspend one company**, never one they belong to, with a message its members read. The status `suspended` closes its workspace, listings and images at once, because every check asks for `active`. Nothing is deleted, its last owner cannot leave, and restoring it brings everything back.
- **Anyone who can read a listing can report it, and members can report something in their own company.** A moderator who does not belong to that company answers; the person who reported reads the answer. Moderators are not shown who reported. The company is not told, and its history does not mention it. Ten reports a day per person.
- **Images are looked at again when a listing is published.** The website downloads each file and refuses one whose content does not match its name, or that holds anything the upload would have removed. Files in use cannot be replaced.
- **Erasing an account clears its address** wherever a company gives it as its contact address.

## Consequences
- **Positive:** the order that ADR-018 asks for is enforced where invitations are made, and one company can be stopped without closing everything.
- **Negative, and known:**
  - A moderator who calls the database directly can publish without the second look at images. Members of a company can still open a file as it was uploaded to their own folder.
  - In a `team` preview, somebody whose staff role is taken away stays a member until they are removed.
  - Staff still cannot open drafts, so a report about one rests on its description, and the remedy is to suspend the company.
  - Nobody is alerted to a report. Admins see the number of open ones.
  - A company can delete what was reported. The report keeps the names and the description only.
- **Settled since:** how a company objects to a removal or a suspension, with proposed periods for reports and suspensions ([ADR-024](ADR-024-objecting-to-a-decision.md)). The periods need approval before a pilot, and the one for decisions about the preview is still open.

## Alternatives considered
- **Only a check box in front of the switch:** nothing would stop outsiders from being invited afterwards.
- **No preview at all before the assessments:** the team could not test on the real site, or would be tempted to confirm what is not true.
- **Checking images in the database:** it cannot read files.
