# Incident runbook

What to do when something goes wrong on the live site (OBS-06). It covers content incidents, personal-data breaches, security issues and outages. The [release runbook](runbook.md) covers planned releases and rollback.

## Roles

Write the names of the people who hold these roles in the internal contacts list, with a deputy for each. This repository is public, so names and phone numbers don't go here.

| Role | Who (by role) | Does |
|---|---|---|
| **Incident lead** | Delivery lead | Opens the incident, decides severity, keeps the timeline, closes it |
| **Comms owner** | Owner (Ikarus AI Labs) | The only person who speaks for the project: notices on the site, replies to the press, messages to affected people |
| **Data protection lead** | DPO | Decides whether a personal-data breach must be reported, and reports it |
| **Editorial lead** | Senior editor | Withdraws or corrects content |
| **Technical lead** | Tech lead | Containment, fixes and deploys |

One person may hold several roles, but the incident lead and the comms owner are named at the start of every incident.

## Severity

| Level | Examples | Response |
|---|---|---|
| **1 Critical** | Personal data exposed; harmful content live (for example operational misuse detail); site taken over; site down for everyone | Start now, at any hour. Contain first, then investigate |
| **2 Major** | A wrong claim on a widely read profile; fiction shown as a real robot; sign-in or the Academy broken; a staff account possibly compromised | Same working day |
| **3 Minor** | A small factual error; a broken link; a cosmetic fault | Normal process: a correction or a pull request |

When in doubt, choose the higher level. It can be lowered later.

## First 30 minutes, every incident

1. **Open a record**: a private incident note (not a public GitHub issue) with the time you became aware, who reported it, what is known and the severity. Every later action goes in its timeline, with the time.
2. **Name the incident lead and the comms owner.**
3. **Contain** using the playbook below. Containment comes before the root cause.
4. **Keep the evidence.** Note the request IDs from server log lines (`x-request-id`), the commit live (`/version.json`), screenshots, and the Studio records. Don't delete logs or rows that may be evidence.
5. **Decide on comms.** Only the comms owner posts or replies.

## Playbooks

### A. Harmful or wrong content is published

- **Harmful, or wrong in a way that could hurt someone** (severity 1–2): a senior editor **withdraws** the profile in the Studio (profile → Workflow → Withdraw from the public site), with a public reason. It leaves the site at once, the address shows a withdrawal notice with the reason, and the withdrawal is listed in the public corrections log. Withdrawal is final, and the web address stays with the withdrawal notice; a fixed profile is published again as a new profile with a new address.
- **Wrong but not harmful** (severity 2–3): **Update this profile** reopens it as a draft. Fix or retire the claim, write the public correction, then review and publish the next version. Readers keep seeing the old version until then, so withdraw instead if the error must not stay up.
- **Content that is not a profile** (lesson text, readiness pages, the D&N hub) lives in this repository. Revert or fix it by pull request, then redeploy on Hostinger, or redeploy the previous commit at once (release runbook, rollback).
- **Early-access material** (`/ready/members`): a senior editor removes the document in Studio → Early-access content. It disappears for every reader at once.
- Afterwards, the editorial lead records what went wrong in the review and checks whether the same source or reviewer touched other profiles.

### B. Fiction labelled as fact, or a real robot labelled as fiction

Dreams & Nightmares concept pages don't exist yet; the hub's labels are in the code. Fix the label by pull request and redeploy, or redeploy the previous commit. If a real robot's profile carries speculative claims, follow playbook A. Severity 2 at least: the separation of evidence and fiction is a core promise.

### C. Personal-data breach

A breach is any accidental or unlawful loss, change, disclosure of or access to personal data: for example an email list exposed, another learner's results visible, or a staff account used by someone else.

1. **Contain** (technical lead):
   - A staff account may be compromised: remove its role in Studio → Staff roles. The database checks staff roles on every request, so access ends at once even if the person is still signed in. Ask the person to remove the authenticator in the Supabase dashboard and enrol again.
   - A key or secret leaked: rotate it in the Supabase dashboard (project settings → API keys) or the GitHub secret, and redeploy. The web app holds no service-role key, by design.
   - A code fault exposes data: redeploy the previous commit (release runbook, rollback), then fix by pull request.
2. **Assess** (data protection lead): what data, how many people, how likely and how serious the harm is. Learning records, email addresses and age-screen outcomes are personal data. Age-screen records never hold the date of birth.
3. **Report to the regulator** if the breach is likely to result in a risk to people's rights and freedoms: to the Information Commission (it took over from the ICO on 30 September 2026, #DL167), **within 72 hours of becoming aware**. If not everything is known, report what is known within 72 hours and add the rest later. If the 72 hours are missed, say why.
4. **Tell the affected people** without undue delay if the risk to them is high: what happened, what it means for them, what we have done, and who to contact. The comms owner sends it; the data protection lead approves the text.
5. **Record every breach** in the breach log, including ones that are not reported, with the facts, the effects and what was done.

### D. Security vulnerability (no breach known)

- A dependency advisory (GitHub's security alerts, or `pnpm audit` in CI): upgrade in a pull request; CI must pass. Severity depends on whether the vulnerable code path is used.
- A report from a researcher: thank them, ask them to keep it private while it is fixed, fix it, and credit them if they agree.
- If there are signs it was used, it is a breach: go to playbook C.

### E. Outage or broken journey

- **Detect**: the Live site check workflow fails (it runs every 6 hours, or by hand), `/health` returns 503, or a reader reports it.
- `/health` says `"database": "unreachable"`: check Supabase's status page and the project dashboard. Nothing in the web app fixes a database outage. Post a notice only if it lasts.
- `/health` says `"maintenance": "attention"`: the site works, but an account deletion or a daily job is late. An admin opens `/studio/admin/retention` to see which. If no job has run, check that pg_cron is on and run `select ops.schedule_maintenance();`.
- The site is down or broken after a deploy: redeploy the previous commit on Hostinger (release runbook, rollback).
- Sign-in emails not arriving: check the Supabase Auth email limits and the email provider. Sign-in uses one-time codes, so readers can retry.

### F. A suspected under-18 account

Not an incident unless data was misused: an admin removes the account in Studio → Accounts → underage removal, which erases it at once. Record the reason there, not in the incident note.

## Closing an incident

The incident lead closes it once it is contained, readers are no longer affected, and any reports are made. Within five working days, write a short review: timeline, cause, what worked, what didn't, and the follow-up work (as issues or pull requests). No blame: the aim is to make it less likely to happen again. Update this runbook with anything it got wrong.

## Rehearsal

Before the public release, run one drill per playbook A and C with the people named above (PRD-08 covers the corrections drill), and record it with the go/no-go notes.
