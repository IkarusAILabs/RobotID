# Draft notices for the marketplace

**Status: drafts for an adviser, 2 January 2027. Not approved, not published, not in force.** They were written with AI help from what the software does. They are not legal advice and do not show that any law is met.

| Draft | What happens to it once approved |
|---|---|
| [Privacy notice: additions](privacy-notice.md) | The sections go into `/privacy`, and the open facts about the whole notice are filled in |
| [Terms](terms.md) | Replaces the text of `/terms` |
| [Rules for companies](company-rules.md) | A new page. Companies agree to it before they submit a listing |

`/acceptable-use` needs small changes as well. They are at the end of the [terms](terms.md#changes-to-acceptable-use).

**How to read them**
- **[TO COMPLETE]** is a fact that only the owner has.
- **[TO BUILD]** is something that was decided and that the software does not do yet.
- **[ADVICE]** is a question for the adviser. The text beside it describes what the software does today, not a legal conclusion.
- Text without a mark describes what is built. If advice changes it, the software may have to change too.

**When they are needed:** before anyone outside the team is invited, pilot companies included ([ADR-018](../../../architecture/adr/ADR-018-marketplace-scope-and-switch.md)). What is stored, who sees it and for how long is in the [data inventory](../data-inventory.md).

## Decided by the owner on 2 January 2027

- Data of the marketplace is kept for one year. What that means for each kind is in the [privacy notice](privacy-notice.md#periods-for-companies).
- Listing is free.
- Reports and objections are answered within a week.
- The rules for companies as drafted, the one about weapons included.
- The database is in Ireland, and the website runs in the United Kingdom. The owner said so; it was not checked with the suppliers.
- The company's details are those of the [public register](https://find-and-update.company-information.service.gov.uk/company/15461256), read on the same day.

## Still to complete

| # | What | Draft |
|---|---|---|
| 1 | An email address for privacy questions, and one for other questions | Privacy, terms |
| 2 | Whether a data protection officer or a representative in the EU is needed, and who | Privacy |
| 3 | How long backups and the logs of the hosting and of Supabase are kept | Privacy |
| 4 | Who sends the sign-in emails, and the email provider for the marketplace, once chosen | Privacy |
| 5 | Whether we promise by when we read a listing or review a document | Company rules |
| 6 | How companies may use our name | Company rules |
| 7 | How we suspend a person's account, and how they object | Terms |
| 8 | From when the texts apply, and how long before we announce changes or close the marketplace | All |

## To build, so that the texts are true

- One year instead of two for earlier and refused versions of a listing, and for suspensions.
- A clean-up after one year for descriptions of withdrawn documents, reviews of documents, earlier prices and outputs, and files that nothing uses.
- After that an admin approves the periods in the Studio. The clean-up stays off until then.
- Nothing reminds moderators or admins that a week is nearly over. Until it does, they have to look at the Studio themselves.

## Questions for the adviser

| # | Question | Where |
|---|---|---|
| A | Which legal ground fits each use, above all passing on an enquiry. It is built on agreement, and taking an enquiry back does not reach what the company has copied | Privacy |
| B | Is the company responsible on its own for an enquiry it has received, and what has to be agreed between us | Privacy, company rules |
| C | Is the wording of the box that a buyer ticks right (`enquiry-1`) | Privacy |
| D | Are our responsibility and its limits described correctly, and what may they say towards businesses and towards sole traders | Terms, company rules |
| E | Which law and courts apply, and what changes for companies and buyers outside the UK | Terms |
| F | Which duties follow from the Online Safety Act and the EU Digital Services Act: a receipt for a report, reasons, deadlines, somebody outside to turn to, details of traders | Company rules |
| G | Do the labels for evidence, "not an offer" and the order of results need other words | Terms, company rules |
| H | Does a company have to agree separately to these rules. Today the person who submits ticks one sentence (`submission-1`), which does not name them | Company rules |
