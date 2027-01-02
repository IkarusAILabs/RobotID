# ADR-030: Reports without an account, and limits on searches

**Date:** 2027-01-01 · **Status:** Proposed. Takes effect when the owner merges it. It works only once the marketplace is open
**Related:** [ADR-023](ADR-023-marketplace-safeguards.md), [ADR-027](ADR-027-search-and-comparison.md), [ADR-029](ADR-029-preparing-to-open.md)

## Context
- Once the marketplace is open, everybody reads listings, but only people with an account could report one.
- A search reads every published listing. Nothing stopped one visitor from running searches without end.

## Decision
**Reports**
- Anyone can report a published listing. We do not ask for a name or an address, and store neither the network address nor anything else about the person.
- The person gets a random number, once, on the page. With it they read our answer at `/solutions/reports`. We keep only a hash, so we cannot find a number again. It never stands in an address, where it would be logged.
- The answer shows what the report was about, but not the text that was sent, in case somebody else has the number.
- Moderators see that a report came without an account, and answer it like any other. It follows the same retention period.
- Reports from people with an account come first in the moderators' list, and a hundred are shown at most, so that false ones cannot bury them.
- Limits: five reports in ten minutes from one network address (in the website's memory only), and sixty an hour from all visitors together (in the database).

**Searches**
- Sixty in a minute from one network address: searches, pages of an industry and comparisons. Then the page says to wait a minute. People who are signed in are not limited. Single listings stay open, also for search engines.
- The count is in the website's memory only. Nothing about who searches is stored.
- `tests/059_search_speed.sql` measures searches with 1,000 listings. None may take three seconds, after which Supabase stops a visitor's question. The first measurement found that searching for checked evidence took 2.9 seconds. Migration `20270208000002` makes that faster without changing any label.

## Consequences
- **Positive:** the two things that ADR-029 still had to build are built.
- **Negative, and known:**
  - Somebody who sends sixty false reports an hour blocks those of other visitors. People with an account can still report. Open reports are never cleaned up, and there is no way to close many at once, so true reports of visitors can wait behind false ones.
  - A moderator could answer a report that they sent themselves without an account. We cannot see that.
  - We cannot ask somebody back, and nobody is told when we have answered.
  - Each website process counts for itself, and a restart forgets. Somebody who uses many addresses, or calls the database directly with the public key, is not stopped by the limit on searches. The three seconds for each question then remain.
  - The network address is the one the hosting passes on. On 2027-01-02 the live site believed an address that a visitor claimed, because we used the first in the list. Since then we use the last, which the host adds. If it ever passes on none, searches are not limited, and all visitors share the limit on reports. That visitors on different networks are counted apart has to be checked on the live site before opening.
  - The page that asks to wait has no error code, which Next.js does not allow there. A search engine that sends more than sixty searches a minute could store that text.
  - Visitors who share an address, as in a large office, share the limit.
  - When the marketplace is closed again, answers cannot be read either.
- **Needs advice:** whether the law asks for more, such as a receipt by email or a name with some kinds of report.

## Alternatives considered
- **Asking for an email address:** we could reply, but would hold personal data for it, and there is no email provider yet.
- **Using the form "Report an error":** it goes to editors, who do not decide about listings, and gives no answer.
- **A puzzle against robots (CAPTCHA):** it keeps some people out and usually sends data to another company. It can be added if false reports become a problem.
- **Counting searches in the database:** every search would then write a row about a visitor.
