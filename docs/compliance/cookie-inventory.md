# Cookies and browser storage

Everything the site keeps in a browser, taken from the code on 1 January 2027. **Status: draft for review.** The assessments are proposals for an adviser. They are not legal advice, and they do not show that any law is met.

Readers see the same list, without the assessment, on `/cookies`. Both come from `apps/web/lib/storage-inventory.ts`, and a test fails when an item is missing here.

## What a visitor gets

**Nothing, when they only read.** No cookie and no local storage. The home page notes in session storage that its opening animation has played. There are no analytics, advertising or third-party items, and no consent banner.

## Inventory

Every item is set by this site. "Supabase library" means code that runs on our own pages and server; the cookie belongs to our domain.

| Name | Set by | Purpose | Technology | Lasts | Holds |
|---|---|---|---|---|---|
| `sb-…-auth-token` | Supabase library | Stay signed in | Cookie, may be split. Readable by scripts on our pages; the library does not mark it Secure | Up to 400 days, renewed in use | Sign-in tokens, account details, email address |
| `sb-…-code-verifier` | Supabase library | Check that a sign-in link opens in the browser that asked. One for each of the last five requests, one for the latest, and a list of them | Cookies, as above | Until sign-out, or up to 400 days. Using a link removes its own | Random values |
| `signup_age_screen` | Our server | Carry a passed age screen to the next step | Cookie, HttpOnly, Secure, `/auth` only | 30 minutes | Random reference |
| `age_screen_hold` | Our server | Stop the age screen being repeated at once | Cookie, HttpOnly, Secure, `/auth` only | 24 hours | The number 1 |
| `auth_next` | Our server | Open the right page after a sign-in link | Cookie, HttpOnly, Secure, `/auth` only | 60 minutes | Address of a page on this site |
| `display-preferences` | Our pages | Apply motion, 2D, text size and content-note settings before the page appears | Local storage | Until sign-out | Those settings |
| `hero-intro-seen` | Our pages | Not play the opening animation twice | Session storage | Until the tab closes | The number 1 |
| `studio-guide-progress` | Our pages | Keep a staff member's place in the staff guide | Local storage | Until sign-out | Steps that are done |

## Proposed assessment

The rules are regulation 6 and Schedule A1 of the Privacy and Electronic Communications Regulations (PECR). The exceptions are described here from the regulator's guidance. **The statute itself was not read**: legislation.gov.uk answered with an error on 1 January 2027. Someone has to check the wording there.

| Name | Is it needed for what the person asked for? | Exception that might apply | Consent asked | How to withdraw or object |
|---|---|---|---|---|
| `sb-…-auth-token` | Yes, to be signed in | Strictly necessary (authentication). **Open:** the guidance's example is a login for the length of a visit; this lasts up to 400 days | No | Sign out |
| `sb-…-code-verifier` | Yes, for sign-in links. **Open:** someone who signs in with the code keeps them until sign-out, and someone who never finishes keeps them for up to 400 days | Strictly necessary (authentication) | No | Sign out; clear cookies |
| `signup_age_screen` | Yes, to create an account in two steps | Strictly necessary | No | Expires; clear cookies |
| `age_screen_hold` | **Open.** It serves our rule, not the person's request | Strictly necessary, if stopping repeat attempts counts; otherwise consent | No | Expires; clear cookies |
| `auth_next` | Yes, it records where they were going | Strictly necessary (a selection) | No | Expires; clear cookies |
| `display-preferences` | Yes, they chose the settings. It is written when the profile opens, even with default settings | Strictly necessary or appearance | No | Sign out |
| `hero-intro-seen` | **Open.** It is a convenience | Appearance, which needs clear information and a simple way to object | No | Close the tab. There is no other way to object |
| `studio-guide-progress` | Yes, staff tick the steps | Strictly necessary (a selection) | No | Sign out |

### Why there are no consent controls

Nothing on the list is clearly outside the exceptions, so a banner would ask for agreement to items that may not need it. If the adviser decides otherwise:

- **`age_screen_hold`:** asking for consent would defeat it, since refusing is free. The realistic choices are to keep it on another ground or to remove it.
- **`hero-intro-seen`:** remove it, and the animation plays on each visit to the home page.
- **Anything added later that needs consent** has to wait for a choice where "no" is as easy as "yes". The site has no such control today.

Page statistics are not collected. If they start, the statistics exception has its own conditions: statistics as the only purpose, clear information and a simple way to object.

## Evidence

| Claim | Test |
|---|---|
| A visitor who opens every public page gets no cookie and no local storage | `apps/web/e2e/storage.spec.ts` |
| Every page checked for accessibility, signed in or not, stores only listed items | `e2e/a11y.spec.ts`, `e2e-integration` (shared helper) |
| The code writes no item that is not listed; every item is assessed here | `apps/web/lib/policies.test.ts` |
| Signing out removes every Supabase cookie and the settings | `e2e-integration/sign-in.spec.ts` |
| The hold is a 24-hour cookie with the value 1 | `e2e/age-screen.spec.ts` |

The storage test has already found one omission. Until this change `/cookies` named a single sign-in link cookie, while the library keeps up to seven.

On 1 January 2027 three pages of the live site were also opened as a visitor: no cookies, local or session storage, databases, caches or service workers.

## Open

1. **Adviser:** the points marked open or unread above: the length of the sign-in, the sign-in link cookies, the hold, the animation note and the wording of the statute.
2. **Security work, phase 11:** whether the sign-in cookies can be hidden from scripts, marked Secure and shortened. The site already tells browsers to use HTTPS only.
3. **Owner:** approve the text of `/cookies`. It is a draft.

Source: [the regulator's guidance on exceptions](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/), read on 1 January 2027.
