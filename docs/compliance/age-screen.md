# The age screen: what it does and what it cannot do

Taken from the code on 1 January 2027. **Status: draft for review.** It is not legal advice, and it does not show that any law is met. The decision behind it is [ADR-015](../../architecture/adr/ADR-015-age-screen-and-session-model.md).

**It asks; it does not verify.** Anyone who types an adult date of birth passes. It is one layer and a record, not the thing that keeps children out.

## How it works

1. Before any account exists, the page asks for a date of birth. It does not say what the answer should be.
2. The database works out the result and keeps only that, with the time and the versions of the screen and terms. The date is not stored.
3. **18 or over:** a random reference goes into a 30-minute cookie. Creating the account uses it up.
4. **Under 18:** a neutral message, and a cookie holding the number 1 for 24 hours. While it is there, the page and the form both refuse.
5. The database refuses every new account, from any source, without a passed, unused screen less than 30 minutes old.
6. Public pages need no account and no screen. New accounts are also limited by the registration setting.

**Changed with this document:** the 24-hour hold was checked only when the page opened. A second tab that still showed the form could send another date and pass. The form now checks it too.

## Tests

| Case | Result expected | Test |
|---|---|---|
| Under 18; adult; 18 today; 18 tomorrow; 29 February | Refused; passes; passes; refused; 1 March in ordinary years | `age-screen.test.ts`, `009`, `e2e/age-screen.spec.ts` |
| Future, impossible or missing date | Never passes | `age-screen.test.ts`, `009` |
| Trying again after a refusal: same page, reload, second tab | Refused for 24 hours | `e2e/age-screen.spec.ts` |
| Hold cookie gone | The form is offered again (a known limit) | `e2e/age-screen.spec.ts` |
| Sign-up cookie gone before step 2 | Start again, no email sent | `e2e-integration/sign-up.spec.ts` |
| Screen older than 30 minutes; used twice; never issued; malformed; refused | No account | `supabase/tests/003`, `009` |
| Calling Supabase Auth directly, without the website | No account, no email | `e2e-integration/sign-up.spec.ts` |
| What is kept in the browser and the database | No date of birth | `e2e/age-screen.spec.ts`, `supabase/tests/001` |

`003`, `009` and `001` are files in `supabase/tests`.

## Known limits

- **A false date passes.** Nothing checks it.
- **The hold is easy to lose.** Another browser, a private window or cleared cookies start again. It slows down a second try; it does not prevent one.
- **The hold is only on the website.** A script that calls the database can try one date after another, up to 1,000 screens an hour for everyone together. We could link attempts only by identifying the visitor, which the design avoids.
- **One screen, several people.** Someone else can use an account that an adult opened.
- **The public pages are open to everyone**, children included. That is deliberate, and it matters for the children's access assessment.
- **Signals are thin.** Refused screens and removed accounts are counted per day. Complaints about child use, support messages and use at school hours have a place in the database, but nothing fills it, and no page shows any of these counts to an admin.

## If this is not enough

ADR-015 says when to move to stronger age checks: the children's access assessment finds children likely to use the site, the signals point that way, or a higher-risk feature is proposed, such as messages between readers, an AI chat or public profiles. **No threshold for the signals has been set.** That is a decision for the owner, with advice.
