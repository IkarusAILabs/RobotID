# Data-protection requests and complaints

How a request is received, checked, answered and recorded. **Status: draft for review.** It describes the software and a proposed way of working. It is not legal advice, and it does not show that any law is met.

## How people ask

| Way | Who | What we know about them |
|---|---|---|
| Download my data; delete my account (profile) | Signed-in readers | Signed in. No one has to act |
| Ask us to erase my data (profile) | Signed-in readers | Signed in |
| Ask about your data (`/privacy#request`) | Anyone. Visitors leave an email address | Signed in, or only what they tell us |
| Make a complaint (`/privacy#complaint`) | Anyone. An address is optional | The same |
| Email or post, logged by an admin | Anyone | To be checked |

[NEEDS FACT] The published email and postal address for requests. Until then the forms are the only way we offer.

## Kinds and deadlines

| Kind | Their own words | Proposed deadline |
|---|---|---|
| Copy of the data (access); portable data | Not stored | One month |
| Correction; limiting use; objection | Needed | One month |
| Erasure | Not stored | One month |
| Complaint | Needed | Acknowledged within 30 days; answered without undue delay |

Deadlines count from the day it arrived. Anything but a complaint can be extended to at most three months from that day, with a reason the person is told. The software **does not pause** a deadline while we wait for proof of identity; whether it may is a question for the adviser.

## Working a request

At `/studio/admin/accounts`, for admins with a second factor.

1. **Take it on.** Choose "Me". The queue shows who deals with each request.
2. **Check who asked.** Record only the result and the way:
   - they were signed in (set automatically);
   - they replied from the account's email address, to a message *we* sent to that address;
   - another way, in proportion to what is asked.
   Do not ask for more than is needed. **Never store a copy of an identity document**, here or in a mailbox.
3. **Do it.**
   - *Copy or portable data:* a reader with an account downloads it from the profile (JSON). For someone without one, search for the address they gave in complaints, requests and invitations. Error reports from visitors carry no name.
   - *Correction:* change it, or say why not.
   - *Limiting use, objection:* there is no switch for this. Agree what stops, and write it in the outcome.
   - *Erasure:* "Erase the account now". See [account deletion](account-deletion.md).
4. **Answer.** Send personal data only by the profile download or to an address that has been confirmed. Do not attach it to an email to an unconfirmed address.
5. **Close it** with what was done and how the answer was sent.

The database refuses to mark a request answered or closed, or to erase an account, before the identity check is decided. If it could not be confirmed, record that, tell the person, and close it.

## What is recorded

- The request: kind, dates, status, owner, identity result, how it was answered, the outcome note, and for some kinds the person's words and address. Admins only.
- The permanent log: status, dates, identity result and staff account IDs. Never the words, the note or the address. The history in the queue is read from it.
- How long: see the proposed periods in [account deletion](account-deletion.md). Not approved, and the clean-up is off.

## Evidence

| Claim | Test |
|---|---|
| Every kind can be sent, with text and an address only where allowed | `supabase/tests/048`, `rights.test.ts`, `home.spec.ts` |
| No answer or erasure before the identity check; only admins with a second factor | `048`, `rights-queue.spec.ts` |
| Deadlines, overdue flags, extensions, forward-only status | `019` |
| No words or addresses in the permanent log | `019`, `046`, `048` |

Their results are on the pull request that added them.

## Not covered

- Nobody is notified when a request arrives or falls due: an admin has to open the queue. Overdue erasures do reach the live-site check.
- The site sends no messages about a request. Answers are written by hand.
- A person who once had a Studio role cannot be erased.

## Decisions needed

1. **Owner:** who answers requests, and who covers when they are away. [NEEDS FACT]
2. **Owner:** the addresses to publish.
3. **Adviser:** whether the deadlines, the identity steps and the wording on the privacy page are right.
