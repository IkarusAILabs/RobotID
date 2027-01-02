# Compliance baseline

Where RobotID stood on 31 December 2026, at the start of the legal and regulatory readiness work, and the plan. It describes the software. It is **not legal advice, not an approval, and not a statement that any law is met**.

Assessments that weigh legal risk, name clearance or supplier contracts belong in the private repository, because this one is public.

## What the system is

| Part | What it does |
|---|---|
| `apps/web` | The website and the staff Studio. Next.js on Hostinger, built from `main` |
| `supabase` | Postgres and sign-in. Tables sit in private schemas; browsers reach them only through views and functions |
| `packages`, `tools` | Shared interface, schemas, scoring, and checks that run on every pull request |

Database: 93 tables, all with row-level security: `account` (6), `learning` (10), `content`, `editorial`, `staging`, `ops` and `marketplace` (25). `account.registration_invites` came with phase 0. `marketplace` is switched off ([ADR-018](../../architecture/adr/ADR-018-marketplace-scope-and-switch.md)).

## Sign-up and the age screen

1. The visitor enters a date of birth. The database works out the outcome and stores only that, the screen version and the time. No column holds a date of birth, and a test checks this.
2. The visitor gives an email address and agrees to the terms. Supabase sends a six-digit code. There are no passwords on the site.
3. A trigger on the sign-in table creates the account in the same transaction. It refuses without a passed, unused screen less than 30 minutes old.

The screen is a self-declaration, so an under-18 can pass it by giving a false date. After a refusal, a 24-hour cookie discourages trying again; clearing cookies removes it. The checks on the outcome are made in the database, so calling the sign-in service directly does not avoid them.

## Personal data

A summary. The full record is the [data inventory](data-inventory.md).

| Data | Where | Who can read it | Deleted |
|---|---|---|---|
| Email address, sign-in records | `auth.users` | Admins, through Studio functions | With the account |
| Account, settings, consents, age-screen outcome | `account.*` | The owner; admins, except consents | With the account |
| Answers, results, progress, badges | `learning.*` | The owner | With the account |
| Reflections on case studies | `learning.case_reflections` | The owner, through functions; staff have no screen or function | With the account, or by the owner |
| Complaints and rights requests | `account.data_subject_requests` | The owner's own; admins | Kept, unlinked from the account. No automatic end date yet |
| Error reports | `editorial.error_reports` | Editors | Kept, unlinked from the account. No automatic end date yet. **See gap 1** |
| Invited addresses | `account.registration_invites` | Admins | When used or withdrawn |
| Failed age screens (no identifier) | `account.age_screen_records` | Admins | No automatic end date yet |
| Network address | Memory of the web server; also the hosts' own logs | Nobody through the site | At restart; the hosts' log periods are not known here |

What the browser keeps is listed on `/cookies`, from `apps/web/lib/storage-inventory.ts`.

## Already in place, with tests

| Control | Evidence |
|---|---|
| One reader cannot see or change another's records; signed-out visitors reach none; what admins can reach is listed | `supabase/tests/003`, `016`, `018`, `021`, `028`, `030`, `046` |
| Readers' personal data stays out of the permanent change log | `019`, `045`, `046` |
| Every table that can hold personal data is in the inventory | `tools/test/data-inventory.test.mjs` |
| Reflections are private and can be exported and deleted | `030` |
| Account deletion with a 14-day window, then erasure, including the sign-in record | `006`, `020` |
| Data download, complaints without an account, 30-day and one-month deadlines | `017`, `019` |
| Every kind of request; identity checked before an answer or an erasure; owner and history | `048` |
| Staff need a role and an authenticator app; role changes are logged | `010` |
| Limits on repeated attempts | `044` |
| No account without a fresh, passed age screen, whichever way it is asked for | `003`, `009`, `e2e-integration/sign-up.spec.ts` |
| Only listed items are kept in the browser; none for a visitor who reads | `policies.test.ts`, `e2e/storage.spec.ts` |
| Old data is removed only after an approval; late deletions are noticed | `047` |
| Server logs remove addresses, codes, tokens and names | `apps/web/lib/ops/log.test.ts` |
| Secret scan and dependency audit on every pull request | `.github/workflows/ci.yml` |
| Quotes checked against the stored source, and review by a second person | `004`, `011` |

## Gaps found

| # | Gap | Phase | State |
|---|---|---|---|
| 1 | The permanent change log copies the whole error report, including its text and the reporter's account ID, so they outlive the account | 1 | Fixed for new rows by migration `20270127000001`. Earlier rows are redacted by `20270128000001`, once deployed; see [the inventory](data-inventory.md#the-permanent-change-log) |
| 2 | Anyone who passed the age screen could open an account, although the closed-beta gates are open | 0 | Fixed by this change, once deployed |
| 3 | Terms said the acceptable-use rules would come later; About and Privacy were out of date | 0 | Fixed by this change |
| 4 | Retention periods are proposed in `architecture/database_design.md` §12, but no job applies them | 1 | Partly closed: migration `20270128000002` adds the job, switched off. Open until the owner approves the periods. See [account deletion](account-deletion.md) |
| 5 | The privacy notice lacks the controller's details, lawful bases, retention and suppliers | 1, 7 | Open. Facts needed |
| 6 | Sign-in cookies can be read by scripts on our own pages, are not marked Secure (the library's defaults), and last up to 400 days | 3, 11 | Open |
| 7 | The content security policy allows inline scripts | 11 | Open; known since SEC-06 |
| 8 | Supabase Auth offers password sign-up through its API, although the site has no passwords. Whether the live project allows it is not checked | 11 | Open. The new rule covers it too; what a password set that way can do needs a test |
| 9 | No published claim has independent evidence | 4 | Open. Pages already say who made each claim |
| 10 | No safety specialist has read the home-safety guide | 0 | Open. See [the claim record](safety-guide-claims.md) |
| 11 | Restore drill, accessibility audit and hosted rate limits not done or not checked | 8, 11 | Open |
| 12 | The privacy page did not mention error reports, and three pages said that everything linked to a deleted account is erased, although reports and requests are kept | 1 | Fixed with gap 1 |
| 13 | One account that could not be erased cancelled the daily erasure of all others, without a trace; accounts that once had a Studio role always failed this way | 1 | Fixed by migration `20270128000002`, once deployed |
| 14 | After restoring a backup, nothing lists the accounts erased since it was made | 1, 11 | Open. Needs a decision |
| 15 | Only erasure and correction requests could be recorded, the identity of the person was not, and an erasure asked for by email could be carried out without a check | 1 | Fixed by migrations `20270128000003` and `20270128000004`, once deployed. See [requests](rights-requests.md) |
| 16 | Nobody is told when a request arrives or falls due | 1 | Open. An admin has to open the queue |
| 17 | The 24-hour hold after a refused age screen was checked by the page but not by the form, so a second tab could try again | 2 | Fixed, once deployed. See [the age screen](age-screen.md) |
| 18 | Signals of child use are counted but shown to nobody, three of the five kinds are never filled in, and no threshold is set | 2 | Open. Needs a decision and a screen |
| 19 | Two stored items may need another ground or consent, and how long the sign-in cookies last is open | 3 | Open. For an adviser. See [the cookie inventory](cookie-inventory.md) |
| 20 | `/cookies` named one sign-in link cookie; the sign-in library sets up to seven | 3 | Fixed, once deployed. Found by the new storage test |
| 21 | The marketplace preview could be opened without the assessments in ADR-018; nobody could report content or suspend one company; an erased person's address could stay as a contact address; an image sent straight to the store could be published with its position | 1, 4 | Fixed by migration `20270201000002`, once deployed. See [ADR-023](../../architecture/adr/ADR-023-marketplace-safeguards.md) for what remains |
| 22 | The privacy notice does not mention companies, invitations, listings, reports or enquiries, and there are no rules for companies | 1, 7 | Open. Drafts for an adviser are in [marketplace-notices](marketplace-notices/README.md). Needed before anyone outside the team is invited |
| 23 | A company cannot object to a removal or a suspension, and no period is set for reports, suspensions and decisions | 1, 7 | Partly closed by migration `20270202000001`, once deployed: a company objects, and somebody who did not decide answers ([ADR-024](../../architecture/adr/ADR-024-objecting-to-a-decision.md)). Periods are proposed and the clean-up is off. Open until the owner approves them, and has two moderators and two admins |
| 24 | Withdrawn evidence and reviews of it have no fixed period; the wording of the evidence labels has had no advice; evidence files are not scanned for malware; several entries in the list of standards have to be confirmed by a person | 1, 7 | Open. Needed before the marketplace opens. See [ADR-025](../../architecture/adr/ADR-025-evidence-and-its-review.md) and [the list of standards](marketplace-frameworks.md) |
| 25 | A company can change price, delivery time and output on a published listing without a check by us; the wording that they are not an offer has had no advice | 1, 7 | Open. Needed before the marketplace opens. See [ADR-026](../../architecture/adr/ADR-026-commercial-terms-and-openness.md) |
| 26 | Buyers' names, addresses and plans are passed to companies. The ground for it, who answers for what, and the wording of the box have had no advice; a company is not told by email that an enquiry arrived | 1, 3, 7 | Open. Needed before the marketplace opens. See [ADR-028](../../architecture/adr/ADR-028-enquiries.md) |
| 27 | Once the marketplace is open, visitors read listings, but only somebody signed in could report one | 1 | Built: anyone can report, and reads our answer with a number ([ADR-030](../../architecture/adr/ADR-030-visitors-reports-and-search-limits.md)). Advice is still needed on whether the law asks for more, such as a receipt by email |

## Policy pages

All ten are `draft` in `apps/web/lib/policies.ts`, and say so at the top. About and Methods have a second text for when the marketplace is open, with a record of its own (`aboutOpen`, `methodsOpen`), so that approving one text does not approve the other. A page becomes `published` only by pull request, with the approver's name and a date. `/acceptable-use` and `/cookies` are new. The "supplied legal-review drafts" mentioned in the brief were not supplied, so the new text describes what the software does.

## Release gates

This change closes no gate in `release/gates.json`. Open: EXT-07, TRU-07, BETA-NAME, DECISION-3, PLT-03, EXT-01, EXT-22, EXT-12, EXT-13, EXT-14, DOD-MAP, PRD-11. Closed earlier, with evidence: AUTH-01, AUTH-05, SEC-02. The richer gate model is phase 12.

## Who can register

`registration_mode` in `editorial.policy_parameters` is the one setting: `disabled`, `restricted` (the default) or `public`. The brief asked for `REGISTRATION_MODE=restricted`. It is a database setting rather than an environment variable because the database is the only place every sign-up passes through. An admin changes it at `/studio/admin/registration`, with a reason, and the change is logged.

## Plan

Each step is its own pull request, in this order, because several touch the same database functions.

1. **Phase 0:** merged on 31 December 2026.
2. **Phase 1a:** error-report log (gap 1), full data inventory, isolation tests for every personal table.
3. **Phase 1b:** retention settings and clean-up job, switched off until the periods are approved; watch for failed deletions; deletion document.
4. **Phase 1c:** rights requests by kind, identity check and owner; supplier record (in the private repository; both suppliers are pending verification).
5. **Phase 2 and 3:** age-screen tests and limits, cookie inventory and assessment. The impact assessment and the children's access assessment are drafts in the private repository, unsigned.
6. **Phase 4 to 6:** wording checks, right of reply, asset register, fiction and AI labels.
7. **Phase 7 and 12:** policy completeness check and the richer gate model.
8. **Phase 8 to 11:** accessibility review, scope document, trade-mark pack, security work.

## Facts needed from the owner

- Ikarus Career Ltd.: number 15461256, registered office Office 403, Screenworks, 22 Highbury Grove, London N5 2ER, United Kingdom (public register, 2027-01-02). [NEEDS FACT] A contact address
- [NEEDS FACT] Who is responsible for data protection.
- [NEEDS FACT] Data processing terms accepted with Hostinger and Supabase, and the regions they confirm.
- [NEEDS FACT] Approved retention periods, and Supabase's backup period on the current plan.
- [NEEDS FACT] How long Hostinger and Supabase keep their own logs.
