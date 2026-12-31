# Readiness content policy (POL-19)

**Status:** draft, version 0.1 (2026-12-12). Owner: editorial lead. Decisions: #DL170, #DL172, #DL173.
The rules on home-safety legal content need counsel review (EXT-23) before any Home and personal
safety page is published.

This policy covers everything in the **Be ready** area (`/ready` and below), and any lesson, case,
exercise or claim tagged for readiness. It sits on top of the general content and information-hazard
policy; where the two differ, the stricter rule applies.

## 1. Purpose

Readiness content helps adults prepare for the changes robots and physical AI bring to their work,
their homes and their society. It must **protect people without teaching harm**, and **inform without
frightening or manipulating**.

## 2. Protective only (#DL172)

Readiness content may help people protect themselves, their households and their rights. It must
**never** explain how to:

- disable, jam, spoof, capture, hack, damage or attack a robot, drone or connected device;
- defeat a security, safety or identification system;
- build, modify or weaponise a robot, drone or payload.

This holds even when the purpose given is self-defence. Content may say that such actions are
dangerous or illegal and point to the proper authorities instead.

Allowed and encouraged:

- securing **your own** devices (updates, passwords, account settings, privacy settings, what data is
  shared);
- recognising possible misuse (surveillance, stalking, harassment) at the level of signs to look for;
- documenting what happened (dates, times, photos, screenshots, keeping messages);
- reporting routes, rights and sources of help.

## 3. Conflict and security: awareness level only

- Describe what military and security systems verifiably do, how they are governed, and what the law
  and treaties say, in text and 2D only (Brief §13).
- Explain how robot footage is manipulated or taken out of context, and how to check it.
- For anything about personal safety in a crisis, **link to official civil-protection guidance**
  (UK first: GOV.UK and the emergency services) rather than writing our own instructions.
- No operational detail: no tactics, targeting, ranges for attack, vulnerabilities or counter-measures.
- Policy review and a second approval are mandatory for every page and claim (RDY-06).

## 4. Work and career

- Describe robots and their use in **kinds of work**, never people or job titles.
- **No scores** of any kind for people, jobs, occupations or employers: no risk scores, percentages,
  rankings or traffic lights (#DL173). Counts of published robots per evidence band are allowed because
  they describe robots.
- Do not predict an individual's future ("your job will go"). Help readers look at their own tasks
  and decide for themselves.
- Advice is general and practical. Point to recognised services for personal advice (careers services,
  Acas, unions, employers). Nothing here is legal, financial or careers advice for an individual.

## 5. Evidence and urgency

- Every factual statement about a robot comes from a reviewed, quoted, published claim.
- Urgency only where the evidence supports it. A demonstration is not a deployment; a pilot is not
  wide use. Use the deployment bands (deployed, piloted, only demonstrated).
- No fear-based wording, countdowns or "act now" pressure. Calm, plain English (reading age about 12).
- General statements in lessons ("robots reach tasks, not whole jobs") are framed as guidance or
  questions to ask, not as statistics, unless a published claim supports them.

## 6. Jurisdiction notes (UK first)

- Legal and rights content names its jurisdiction ("In the UK…") and links to the official source.
- Other countries get a plain pointer ("Elsewhere, ask your national…") until they are covered.
- Home and personal safety legal content is reviewed by counsel before publication (EXT-23).

## 7. Review route

| Content | Review needed before publication |
|---|---|
| Work and career pages and lessons | Editorial review by an editor who did not write it |
| Readiness claims on profiles | Normal claim review (four eyes) |
| Home and personal safety | Editorial review, policy review, counsel review (EXT-23) |
| Conflict and security | Editorial review, policy review and uplift test, second approval by a senior editor |

Lesson text in code is reviewed through the pull request or commit review, by someone other than the
author, against this policy.

## 8. Checklist for every readiness item

1. Does it only help people protect themselves, or does any sentence help someone attack, disable or
   defeat a robot, drone or device? If the latter, remove it.
2. Is every fact about a robot backed by a published, quoted claim?
3. Does anything score, rank or predict a person or a job? Remove it.
4. Is the urgency proportionate to the evidence band?
5. Does legal or rights content name its jurisdiction and link to the official source?
6. Has it had the review its row in section 7 requires?

## 9. Early access for signed-in readers (owner decision, 2026-12-12)

The owner decided to show Home and personal safety, and Conflict and security, content to
signed-in readers before the reviews in §7 are complete. Conditions:

- Only at `/ready/members/**`: any signed-in account, checked by the proxy and again by each page.
  Signed-out visitors are sent to sign in. Never in the sitemap; `robots.txt` disallows it; pages
  are `noindex` and never cached by shared caches.
- Every page carries the early-access notice: still being reviewed, including legal review; may
  change; not legal advice.
- The text is not in the public code. It is kept in the private content repository and
  imported by a senior editor in the Studio (Early access); the database serves it only to
  signed-in accounts, through functions that remove reviewers' notes.
- Reviewers' notes stay in the Studio and the review copy; readers never see them.
- Everything else in this policy still applies in full: protective only, awareness level only for
  conflict, no scores.
- Moving any item to the open site still needs the full review route in §7.

**Risk accepted by the owner:** signed-in readers can read text that counsel has not yet checked.
Any account can sign up, so "signed-in" limits reach and search indexing; it is not a review.

## 10. Home robot safety guide on the open site (owner decision, 2026-12-31)

The owner decided to release the guide at `/ready/home-robot-safety` on the open site before the
counsel review in §7 (EXT-23). This covers that guide only. Conditions:

- It explains public marks and standards and what to ask a maker. It gives no verdict on any robot
  and no legal advice, and says so on the page.
- Every mark, standard and rule links to a page of the body behind it or of a recognised publisher.
- Everything else in this policy still applies. Other Home and personal safety content still needs
  the full review route in §7 before it is on the open site.

**Risk accepted by the owner:** the public can read text that counsel has not checked. The review is
still wanted; when it happens, record it here and correct the guide if needed.
