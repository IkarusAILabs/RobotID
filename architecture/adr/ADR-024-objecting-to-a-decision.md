# ADR-024: How a company objects to a decision, and how long decisions are kept

**Date:** 2027-01-01 · **Status:** Proposed. Takes effect when the owner merges it
**Related:** [ADR-022](ADR-022-what-publishing-a-listing-means.md), [ADR-023](ADR-023-marketplace-safeguards.md)

## Context
- We can refuse a listing, remove it, or suspend a company. The company read our reasons and could do nothing with them but change its text. ADR-022 and ADR-023 want a way to object before anyone outside the team joins.
- Nothing said how long copies, reasons, reports and suspensions are kept.

## Decision
- **What can be objected to:** changes asked for, a removal, and a suspension. Once for each decision. A new decision can be objected to again.
- **Who objects:** an admin or owner of the company, in the workspace, also while the company is suspended. The website then offers only the objection to the suspension.
- **Who answers:** for a listing a moderator, for a suspension an admin, both with an authenticator app. Never the person who decided, the person who submitted that version or wrote the objection, or a member of the company. The database refuses them.
- **What they read:** the objection, what we told the company, and the copy. A copy that was refused or removed can be read, and its images are kept, only while an objection to it is open. They do not see who objected or who decided, and the company does not see who answered.
- **What agreeing does:**
  - A suspension ends at once.
  - For a listing it is recorded, and nothing is published. The company can submit again whatever we answer, because its register check, images and profile may have changed since. A moderator checks it as usual.
- **Restoring a company settles its objection**, also when the admin who suspended it does so.
- **Periods, as proposals** (since [ADR-031](ADR-031-one-year-for-the-marketplace.md) all are 12 months)**:** reports 12 months after our answer; copies of listings that we refused or that are no longer published, 24 months after that, with our reasons and the objection, and none of a solution while an objection about it is open or was answered within that time; suspensions 24 months after they end. They are three more kinds in the clean-up at `/studio/admin/retention`. That clean-up stays off until somebody approves every period, and an approval given before is withdrawn.

## Consequences
- **Positive:** a second person looks at a disputed decision, and the company gets the answer where it read the reasons.
- **Negative, and known:**
  - **It needs two people.** With one moderator nobody can answer about a listing, and with one admin nobody can answer about a suspension. That admin can still restore the company.
  - Nobody is alerted. Admins see the number of open objections, and the company has to look for its answer.
  - There is no deadline, for the company or for us.
  - A company can still delete a solution or itself. The copy, our reasons and the objection go with it, and the log keeps that they existed.
  - After a clean-up, version numbers of a solution can start again.
  - If a suspended company loses its last owner, its objection stays open until a second admin answers, and agreeing does not reopen it.
- **Not settled:** the periods, a deadline for our answer, and whether the company can go to somebody outside. The owner decides, with advice.

## Alternatives considered
- **Publishing again at once when we agree:** quicker, but it could show a changed company name or a deleted image that nobody has looked at.
- **Messages back and forth:** a lasting record of a conversation with more personal data in it, for what one clear answer should settle.
- **Letting the same person answer when there is nobody else:** it would look like a second opinion and would not be one.
