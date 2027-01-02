# Personal data inventory

What personal data the site holds, taken from the database and the code on 31 December 2026. **Status: draft for review.** It is not legal advice, and it does not show that any law is met.

- **Lawful bases are proposals.** Nobody qualified has confirmed them.
- **Retention periods are proposals.** A clean-up job exists and is switched off until someone approves them ([account deletion](account-deletion.md)). Until then "kept" means kept with no end date.
- [NEEDS FACT] marks what the owner has to supply.

`tools/test/data-inventory.test.mjs` fails when a table that can hold a person's data is missing here.

## Readers and visitors

| Data | Where | Collected | Purpose | Proposed lawful basis |
|---|---|---|---|---|
| Email address and sign-in records | `auth.users` and related tables run by Supabase Auth | At sign-up and sign-in | Signing in; finding the account for a request | Contract |
| Account: status, version of the terms accepted, day last active (never filled in today), deletion dates | `account.users` | At sign-up; when deletion is asked for | Running the account | Contract |
| Settings: motion, 2D, text size, reminders, statistics opt-out, content notes | `account.user_profiles` | When changed in the profile | Accessibility and choice | Contract |
| Consents and objections, with version and time | `account.consent_records` | At sign-up and in settings | Showing what was agreed | Legal obligation or legitimate interests |
| Age screen: outcome, screen and terms version, time. **Never the date of birth.** A column for a hashed client hint exists; the website does not send one | `account.age_screen_records` | Before sign-up | Keeping the service for adults | Legitimate interests |
| Quiz attempts and answers, results | `learning.quiz_attempts`, `learning.quiz_answers` | When a reader saves or takes a check | Showing the reader their result | Contract |
| Case study choices and scores (no free text) | `learning.case_study_attempts`, `learning.rubric_scores` | When a reader asks for a score | Showing the reader their result | Contract |
| Skill evidence, levels, milestones, badges, unlocked lenses | `learning.competency_evidence`, `learning.user_progress`, `learning.user_ranks`, `learning.user_badges`, `learning.user_unlocks` | Worked out from results | Showing progress. Not used to rank people | Contract |
| Reflections: free text, which can contain anything the reader writes | `learning.case_reflections` | When a reader saves one | The reader's own notes | Contract |
| Rights requests and complaints: free text for complaints, corrections, limits and objections; a reply address; whether and how we confirmed who asked (never a document); the admin dealing with it | `account.data_subject_requests` | From the profile or the privacy page; logged by an admin when sent by email or post ([how they are handled](rights-requests.md)) | Answering them and showing that deadlines were met | Legal obligation |
| Error reports: free text, page, and the account if signed in | `editorial.error_reports` | From the report page | Correcting the site | Legitimate interests |
| Invited address and who invited it | `account.registration_invites` | When an admin invites someone | Opening accounts by invitation | Legitimate interests |
| Company details. Personal data when the company is a sole trader or the contact address is a person's | `marketplace.companies` | When a member writes them. Only while the marketplace is switched on | Presenting the company | Contract |
| Which companies a person belongs to, and their role | `marketplace.company_members` | When they set up a company or accept an invitation | Deciding what they may do | Contract |
| Address invited to a company, and who invited it | `marketplace.company_invites` | When an admin or a company member invites someone | Joining by invitation | Legitimate interests |
| What a company writes about its solutions, and images of them. Not meant to hold personal data, but free text, or a person in a picture, can be. The website removes positions and camera details from images, and looks again before a listing is published | `marketplace.solutions`, `marketplace.solution_terms`, `marketplace.solution_capabilities`, `marketplace.solution_specifications`, `marketplace.solution_media`; files in the private store `marketplace-media` | When a member writes or adds them. Only while the marketplace is switched on | Presenting the solution | Contract |
| Copies of listings that were submitted, with who submitted, decided and ended them, and a moderator's reasons and message. The copy cannot be changed, so a name in it stays until it is deleted | `marketplace.solution_versions` | When a company submits a solution. Only while the marketplace is switched on | Showing buyers what was checked, and settling disputes | Contract for the copy; legitimate interests for who decided |
| That a company was found in a register, where and when, and who looked | `marketplace.company_checks` | When a moderator checks a company | Protecting buyers from companies that do not exist | Legitimate interests |
| Reports of a listing or of something in a company: who reported, if they have an account, the text, our answer and who gave it. Without an account: nothing about the person, only a hash of the number that opens the answer. The text can name people | `marketplace.content_reports` | When somebody reports. Only while the marketplace is switched on | Dealing with harmful, unlawful or wrong content | Legitimate interests |
| Why a company was suspended, when, and which admins suspended and restored it | `marketplace.company_suspensions` | When an admin suspends a company | Protecting users, and giving the company reasons | Legitimate interests |
| What a company writes against a decision of ours, who wrote it, our answer and who gave it. The text can name people | `marketplace.objections` | When an admin or owner of a company objects. Only while the marketplace is switched on | Having a second person look at a disputed decision | Legitimate interests |
| What a company states about standards, laws and cybersecurity, and which document supports it. Not meant to hold personal data, but free text can | `marketplace.claims`, `marketplace.claim_evidence` | When a member writes it. Only while the marketplace is switched on | Showing buyers what the company states | Contract |
| Documents a company supplies as evidence: what it says about them, who uploaded and who withdrew them, and the file. A certificate or report can name the people who signed it | `marketplace.evidence_documents`; files in the private store `marketplace-evidence` | When a member uploads one. Only while the marketplace is switched on | Checking what the company states | Contract; legitimate interests for who uploaded |
| What a reviewer found about a document, with a message to the company, and who reviewed it | `marketplace.evidence_reviews` | When somebody reviews a document | Showing how far something was checked, and settling disputes | Legitimate interests |
| What a company states about price, delivery, output, terms and openness. Numbers and choices hold no personal data. The terms are not meant to, but free text can | `marketplace.commercial_offers`, `marketplace.production_declarations`, `marketplace.solution_openness`; the terms in `marketplace.solutions` | When a member writes it. Only while the marketplace is switched on | Showing buyers what the company states | Contract |
| What a buyer writes to a company: name, sign-in address, organisation, country, the problem, requirements, quantity, date and budget; which wording they agreed to; and what the company says became of it | `marketplace.enquiries` | When a buyer sends one. Only while the marketplace is switched on | Passing it to the company that the buyer chose | Consent, as built. For an adviser to confirm |
| Which admin opened the preview, for whom, what they confirmed and where the documents are | `marketplace.preview_decisions` | When an admin opens the preview | Showing who decided | Legitimate interests |
| Accounts waiting for their sign-in record to be removed: account ID only | `ops.auth_user_deletions` | During erasure | Finishing the erasure | Legal obligation |
| Network address, to count attempts | Memory of the web server | On sign-in, age screen and forms | Stopping abuse | Legitimate interests |
| Network address and request details | Logs of Hostinger and Supabase | On every request | Running and securing the service | Legitimate interests |
| Items in the browser | Listed on `/cookies` | As listed there | As listed there | See [the cookie inventory](cookie-inventory.md) |

Free text can contain special category data if someone chooses to write it. Nothing asks for it.

## Who can read it, and when it goes

| Data | Readable by | When the account is deleted | Otherwise (proposed) | Supplier |
|---|---|---|---|---|
| Email address and sign-in records | Admins, through Studio functions; whoever holds the database keys | Deleted, by the same action or the daily job | — | Supabase |
| `account.users`, `account.user_profiles` | The reader; admins | Deleted | Inactive for 24 months: notice, then deletion. Needs the day last active, which is not recorded yet | Supabase |
| `account.consent_records` | The reader | Deleted | — | Supabase |
| `account.age_screen_records` | The reader; admins | Deleted | Refused screens: 30 days, then a daily count only | Supabase |
| All `learning` tables except reflections | The reader. No staff rule exists | Deleted | — | Supabase |
| `learning.case_reflections` | The reader, through functions. Nobody signed in can read the table, staff included | Deleted | The reader can delete it at any time | Supabase |
| `account.data_subject_requests` | The reader, own only; admins | **Kept**, without the link to the account. The text and contact address stay | Text and address removed 12 months after closing (the brief, and the setting today) or 24 (the database design): the owner decides. The rest 6 years | Supabase |
| `editorial.error_reports` | Editors | **Kept**, without the link to the account | 12 or 24 months after closing, as above | Supabase |
| `account.registration_invites` | Admins | Already deleted when the invitation was used | Expired invitations: 30 days | Supabase |
| `marketplace.companies` | Its members; marketplace moderators and evidence reviewers. Admins see names, status and number of members | Kept while other members remain. If the person's own address is the contact address, it is cleared. If the last owner goes, the company closes and its contact address is deleted. If the last member goes, it is deleted | — | Supabase |
| `marketplace.company_members` | Members of the same company, who also see each other's sign-in address | Deleted | Until they leave or are removed | Supabase |
| `marketplace.company_invites` | The company's admins and owners, or RobotID admins for a new company; the invited person | Deleted | 14 days. Deleted when answered or withdrawn, and expired ones the next night | Supabase |
| `marketplace.solutions`, `solution_terms`, `solution_capabilities`, `solution_specifications`, `solution_media` | Members of the company, through functions. Staff cannot read drafts | Kept with the company, without a link to who wrote them. Deleted with it | Until members change them, or an admin or owner of the company deletes the solution | Supabase |
| `marketplace.solution_versions` | Members of the company see what became of it, not who decided. Moderators read one that is waiting or published, or that the company objects about. Whoever may read listings reads a published one | Kept with the company, without a link to who submitted or decided. Deleted with it | Until the solution is deleted. One that is taken back before an answer is deleted at once. Earlier versions: 12 months, once the clean-up is approved and on | Supabase |
| `marketplace.company_checks` | Moderators. Readers of a listing see the register and the date | Kept with the company, without a link to who checked. Deleted with it | Until it is replaced or taken back | Supabase |
| `marketplace.content_reports` | The person who reported sees their own, with our answer. Without an account, whoever has the number sees the answer, not the text. Moderators who do not belong to the company see the text, not who sent it. Admins see how many are open. The company is not told | Kept, without a link to who reported or answered. Text stays as written | 12 months after our answer, once the clean-up is approved and on | Supabase |
| `marketplace.enquiries` | The buyer. Owners and admins of the company it went to, never its contributors. No staff, except a moderator while a report by the company is open, without the address, and logged | Deleted. What the company has copied stays with the company | Until the buyer takes it back, or until we have answered a report about it. A row without what they wrote then stays, for the daily limits. All of it: 12 months after it was sent, once the clean-up is approved and on | Supabase; the company, which then answers for its own copy |
| `marketplace.company_suspensions` | Members of the company read the message while it is suspended. Admins | Kept with the company, without a link to the admin. Deleted with it | 12 months after it ends, once the clean-up is approved and on | Supabase |
| `marketplace.objections` | Members of the company, with our answer and without names. Open ones: moderators (about a listing) or admins (about a suspension) who do not belong to the company, without who wrote it. Admins see how many are open | Kept with the company, without a link to who wrote or answered it. Text stays as written. Deleted with the company or the solution | As long as the decision it is about | Supabase |
| `marketplace.claims`, `claim_evidence` | Members of the company. Others read the copy in `marketplace.solution_versions` | Kept with the company, without a link to who wrote them. Deleted with it or with the solution | Until members change them | Supabase |
| `marketplace.commercial_offers`, `production_declarations`, `solution_openness` | Members of the company, and moderators who do not belong to it. Readers of a published listing see the newest numbers, and openness from the copy | Kept with the company. They do not say who wrote them; the log does, until the account is erased. Deleted with the solution | Earlier numbers: 12 months after they were replaced, once the clean-up is approved and on. Openness: until members change it | Supabase |
| `marketplace.evidence_documents` | Members of the company, without who uploaded it. Evidence reviewers who do not belong to the company, while a copy that is waiting or published names it. Readers of a listing see title, issuer, reference, scope and dates | Kept with the company, without a link to who uploaded or withdrew it. Deleted with it | Until withdrawn. One that no copy named and nobody reviewed is then deleted. The description of any other: 12 months after that, and until no copy of a listing names it, once the clean-up is approved and on | Supabase |
| `marketplace.evidence_reviews` | Members of the company see the finding and the message, not who wrote it. Other reviewers the same. Readers see the label and its date | Kept, without a link to the reviewer. Deleted with the company, the solution or the document | 12 months after another one replaced it or no copy of a listing uses it, once the clean-up is approved and on | Supabase |
| Files in `marketplace-evidence` | Members of the company. Evidence reviewers as above. Never moderators or readers. Admins, once nothing uses a file | As above. Files of a deleted company stay in the store until an admin deletes them in the Studio | Deleted when the document is withdrawn. Unused files: no fixed period yet. An admin has to look | Supabase |
| `marketplace.preview_decisions` | Admins see the last one | Kept, without a link to the admin. A name typed into the reference stays | No fixed period yet | Supabase |
| Files in `marketplace-media` | Members of the company. Moderators while a copy is waiting or the company objects about it, and readers while it is published. Admins, once nothing uses a file | As above. Files of a deleted company stay in the store until an admin deletes them in the Studio | Unused files: no fixed period yet. An admin has to look | Supabase |
| `ops.auth_user_deletions` | Nobody signed in | Removed when the sign-in record is gone | — | Supabase |
| `auth.audit_log_entries`, the sign-in log: email address, network address, time | Whoever holds the database keys | **Not affected** | 90 days | Supabase |
| Attempts counted in memory | Nobody | — | Gone when the server restarts, at the latest | Hostinger |
| Hosts' logs | Whoever has the hosting accounts | Not affected | 90 days proposed. [NEEDS FACT] what each host does | Hostinger, Supabase |
| Backups | Whoever has the Supabase account | **Copies stay until backups expire** | 35 days proposed. [NEEDS FACT] the period on the current plan | Supabase |

Self-service deletion happens after 14 days, a rights request is completed by an admin, and an under-18 account is erased at once.

Sign-in emails go out through the mail service set in Supabase. [NEEDS FACT] which one the live project uses; it is a further supplier if it is not Supabase's own.

## Staff

| Data | Where | Purpose | Readable by | Kept |
|---|---|---|---|---|
| Roles, and who gave or removed them | `editorial.staff_roles` | Access control | The person; admins | As a record; the account cannot be erased while it exists |
| Who wrote, reviewed, published or changed something | `created_by`, `updated_by`, `reviewer_id` and similar columns; `editorial.reviews`, `editorial.publication_events`, `editorial.source_read_confirmations`, `staging.agents` | Accountability for what is published | Editors | With the published record |
| Marketplace actions: account ID of whoever acted and whoever it was about, with a fixed code | `marketplace.audit_events` | Showing who did what in the marketplace, to which company or solution. Holds no name, address or text | Marketplace moderators and evidence reviewers; a company's admins and owners for their own company | As a record. The account ID is removed when the account is erased |
| Admin who removed an under-18 account | `ops.underage_account_removals` | Showing how it was handled. It never names the reader | Nobody through the site | No end date |
| Who reviewed a child-use signal | `ops.child_use_signals` | Following up counts, which name no reader | Nobody through the site | No end date |

## The permanent change log

`editorial.change_events` records changes. Rows cannot be edited or removed, and editors can read them, so readers' personal data must not enter it.

| Source | What is logged |
|---|---|
| 15 editorial and content tables | Whole rows: published content and staff account IDs. `supabase/tests/046` holds the list, so adding a table needs a decision |
| Rights requests | Status, dates, the result of the identity check, and the admin. Not the text, address or account |
| Invitations | That one was made or withdrawn, and by which admin. Not the address |
| Policy settings | The setting, the reason and the admin |
| Error reports | Status, target, and the staff member's action. Not the text, page, note or reporter |

**Rows written before that migration** held the full text of each earlier error report, and the account ID if the reporter was signed in. The owner chose on 31 December 2026 to redact them. Migration `20270128000001` removes the text, page, note and reporter, keeps each event, its date, the status and the staff member, and logs that it was done. It cannot be undone. Database backups made earlier keep the old rows until they expire.

## Not collected

Readers' names, readers' photographs, phone numbers, location, contacts, payment details, advertising identifiers and page-view statistics. The database has no column for a date of birth, which `supabase/tests/001` checks. A company may upload pictures of its products, listed above. `marketplace.taxonomy_terms` and `marketplace.frameworks` hold only our own lists of industries, problems, measures, standards and laws.
