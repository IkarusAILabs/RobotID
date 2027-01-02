# Account deletion

What happens when a reader's account is deleted, taken from the code on 31 December 2026. **Status: draft for review.** It is not legal advice, and it does not show that any law is met. Periods marked *proposed* are not approved, and nothing applies them.

## Three ways an account is deleted

| Way | Who starts it | When the data goes | Can it be stopped |
|---|---|---|---|
| **Delete my account**, in the profile | The reader, by typing DELETE | 14 days later, at the next daily run (03:17 UTC) | Yes: signing in during the 14 days cancels it |
| **Ask us to erase my data**, in the profile, or a request by email or post | The reader; an admin completes it | When the admin presses "Erase the account now". Due within one month | Until then, by telling us |
| **Under-18 account** | An admin, after the removal procedure | At once | No |

The reader is signed out everywhere as soon as they ask. The profile page says what will be erased, what is kept and that there are 14 days, before the reader confirms.

**No second sign-in is asked for.** The site has no passwords; a reader confirms by typing DELETE in a signed-in session. Someone else using that session could start a deletion, and the reader would then find themselves signed out and can cancel by signing in. The owner decides whether a fresh emailed code should be required too.

## What is erased

- The account, settings and consents.
- The age-screen record.
- Every answer, result, level, badge and unlocked lens.
- Every reflection.
- The email address and the sign-in record. The daily job at 03:47 UTC removes these after a self-service deletion; the other two ways remove them in the same step.

## What is kept

| What | Why | For how long |
|---|---|---|
| Rights requests and complaints, without the link to the account. The text and contact address of a complaint stay | To show that it was answered in time | *Proposed:* text and address 12 months after closing, the rest 6 years |
| Error reports, without the link to the account | To keep the record of a correction | *Proposed:* 12 months after closing |
| Sign-in log of Supabase Auth, which can hold the email address and network address | Security | *Proposed:* 90 days. Today: until Supabase removes it. [NEEDS FACT] its period |
| Database backups | Recovery | [NEEDS FACT] the backup period on the current plan. 35 days was proposed |
| Logs of Hostinger and Supabase | Running the service | [NEEDS FACT] their periods |

So a deletion is **not complete on the day it runs**: copies stay in backups and hosts' logs until those expire. After restoring a backup, run `select ops.purge_pending_deletions();` and `select ops.purge_auth_users();`. Accounts erased after the backup was made come back with it and have to be erased again; closed erasure requests do not say whose they were, so there is **no list to work from yet**. That is an open gap.

## Studio accounts

An account that has, or once had, a Studio role cannot be erased: the role is part of the record of who published what. The profile now says so when the reader asks. Before this change a former member of staff was promised an erasure that failed every night. What to do with such a request is a decision for the owner, with advice.

## If a deletion does not finish

- Each account is erased on its own. If one fails, the others still go, the run is marked failed with an error code, and it is tried again the next day. Before this change one failure cancelled the whole run and left no trace.
- Admins see late accounts, sign-in records and requests, and jobs that did not run, as counts, at `/studio/admin/retention`.
- `/health` says only "ok" or "attention". The live-site check, which runs every six hours, fails on "attention", and GitHub tells whoever follows the repository's workflows.

## Clean-up of other old data

`ops.purge_expired()` removes data past its period. It is **off**, and it does nothing until an admin records who approved the periods and then switches it on, each with a reason. Changing a period withdraws the approval and switches it off.

| Data | Proposed period | Never touched |
|---|---|---|
| Age screens that led to no account | 30 days | |
| Expired invitations | 30 days after they expire | |
| Sign-in log | 90 days | |
| Log of automatic jobs | 90 days | |
| Error reports | 12 months after closing | Open reports |
| Text, address and notes of requests and complaints | 12 months after closing | Open requests |
| The rest of the record of a request | 72 months after closing | Open requests |
| Marketplace: reports | 12 months after our answer | Open reports |
| Marketplace: copies of listings, with our reasons and the objection | 12 months after we refused them, they stopped being published or we answered the objection | Copies that are waiting or published, and all of a solution with an objection that is open or that we answered within the period |
| Marketplace: suspensions, with the objection | 12 months after they end | Present ones, and those with an open objection |
| Marketplace: enquiries | 12 months after they were sent | Those with an open report |
| Marketplace: descriptions of documents, with our checks of them | 12 months after the company withdrew the document, or later, once no copy of a listing names it | Documents that were not withdrawn |
| Marketplace: our checks of documents | 12 months after another check replaced them, or after the check once no copy of a listing says what it was about | The last check of anything that a copy still says, and any check that decides from when the last one counts |
| Marketplace: earlier prices and delivery times; earlier output figures | 12 months after they were replaced | The last ones, however old |

At most 1,000 records of each kind go in one run. The permanent log gets the number of each kind, and nothing about whose they were.

The owner decided on one year for the marketplace on 2 January 2027 ([ADR-031](../../architecture/adr/ADR-031-one-year-for-the-marketplace.md)). That is not yet the approval in the Studio.

Files are not covered, because the database cannot delete them. When a company withdraws a document, the site deletes its file. Files that nothing uses any more are listed in the Studio, and an admin deletes them there.

Not covered: accounts that have been inactive for a long time, because the day of last use is not recorded; and staff records.

## Evidence

| Claim | Test | State |
|---|---|---|
| Deletion after the window; cancelling; under-18 removal; erasure on request | `supabase/tests/006`, `017`, `019`, `020` | Tested |
| One failed account does not stop the rest; the failure is recorded; former staff are told | `supabase/tests/047` | Written; see the pull request for the result |
| Clean-up stays off without an approval; what it removes and keeps; only admins with a second factor can change it | `supabase/tests/047`, `retention.spec.ts` | Written; see the pull request for the result |
| Late deletions reach `/health` | `047`, `apps/web/lib/ops/health.test.ts` | Written; see the pull request for the result |
| The clean-up on the live database | — | Not run. It is off |
| Restoring a backup and erasing again | — | Not done (gap 11 in the [baseline](baseline.md)) |

## Decisions needed

1. **Owner:** the periods above, or others. The approval covers all of them, those of the marketplace included. Complaint and report text: 12 months (the brief) or 24 (the database design).
2. **Owner:** whether deleting an account should need a fresh emailed code.
3. **Owner, with advice:** erasure requests from people who once had a Studio role.
4. **Owner, with advice:** a short-lived list of erased account IDs, so that a restored backup can be cleaned.
5. **Adviser:** whether these periods and reasons are right.
