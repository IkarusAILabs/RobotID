# apps/web (`@platform/web`)

The Next.js 16 App Router web app: the public site (robot profiles, Robotics Universe, the 3D explorer, readiness and Academy), the Profile with data rights, sign-in, and the staff Studio. It uses the design-system package `@platform/ui` (`packages/ui`), which the app compiles from source (`transpilePackages`).

The product name is never typed into source code. It comes from `brand.productName` in `packages/ui/src/tokens/brand.ts`. A lint rule fails the build if the literal name or the former provisional name appears anywhere else (tests and e2e specs are exempt).

## What works

| Route | Screen | Rendering | Notes |
|---|---|---|---|
| `/` | S-01 Home | Static + ISR (300 s) | Featured published robots, one published robot a day as a "Demo or deployment?" question (HOME-01), the three readiness pathways with missions, the trust lines, and the latest updates, corrections and withdrawals (HOME-03); publishing and withdrawing revalidate it. A browser with a session cookie also gets a "Continue learning" card with the reader's next step (HOME-02), fetched from `/journey/next` and never in the cached HTML. Missions end with the case study an editor chose, if any (HOME-04, `lib/cases/featured.ts`) |
| `/universe` | S-02 Browse with search and filters (CAT-01, CAT-02) | Static + ISR (300 s) | Rows from the `public.evidence_profiles` view when Supabase env vars are set, otherwise an empty state that says there is no data source. Search (name, model line, maker) and filters (category, maturity, deployment status, evidence class) run in the browser on a slim copy without sources (`toBrowserProfile`); the state lives in the query string (`lib/universe/filter.ts`) |
| `/universe/category/[code]` | Category guide | Static + ISR (300 s) | Robots placed by reviewed kind-of-work tags (`lib/universe/categories.ts`), with category art and the tagged claims |
| `/universe/[slug]` | Evidence profile | Static + ISR (300 s) | Maturity, deployment status, evidence mix, property table, every claim with its quote, source and kind of source (`profile_source_types()`, EVD-08), an autonomy assessment per use (EVD-05), measurements whose published values differ, side by side with sources and dates (CAT-05, `lib/profile/conflicts.ts`), corrections, and from the second version a version history with superseded values and their dates (`profile_history()`, EVD-03); publishing revalidates it. A withdrawn profile's address shows a notice with the public reason (STU-12), not indexed |
| `/universe/[slug]/card` | Share card (CAT-15) | Generated, ISR (300 s) | 1200×630 PNG used as the profile's Open Graph image: name, maturity label, deployment status, claim count, date checked and the non-affiliation note, never a score. The address carries the version number, so a new version gets a new card. 404 when the profile is not published |
| `/universe/compare` | S-05 Compare (CAT-06) | Static + ISR (300 s) | Two or three non-speculative robots from `?ids=a,b,c`, in the reader's order: a table of maker, model, status and every claim property with its evidence class. No totals, winner or ordering by attribute; "differences only" never hides limitations or autonomy (`lib/universe/compare.ts`). The picker is a GET form, so it works without JavaScript |
| `/explore` | 3D explorer | Static | Client `Explorer` from `packages/viewer3d`: nine illustrative models, one per body form, with hotspots, viewpoints, keyboard control and a 2D fallback |
| `/ready` | RDY-01 Be ready hub (Revision 2.8) | Static + ISR (300 s) | The three readiness areas; "How close is it?" counts published robots per band (deployed / piloted / only demonstrated, `lib/readiness/bands.ts`); boundaries. Publishing revalidates it |
| `/ready/demo-or-deployment` | RDY-04 "Demo or deployment?" (CSC-02, HOME-01) | Static + ISR (300 s) | One published robot at a time: the reader picks a band, then sees the reviewed deployment status and use-related claims with quotes. Client component; nothing stored or scored |
| `/ready/work` | RDY-02 Work and career (first cut) | Static + ISR (300 s) | Twelve kinds of work (`lib/readiness/work.ts`, mirroring `util.work_task_groups()`); for each, the published robots with a claim tagged with it, counted by band, the furthest band, and the tagged claims with quotes. Describes robots, never people or jobs. Publishing revalidates it |
| `/ready/work/path`, `/ready/work/path/[lesson]` | RDY-03 Work and career learning path | Static (5 lessons, `generateStaticParams`) | Lessons in `lib/readiness/work-path.tsx`, written to the readiness content policy; two retrieval questions each (`components/ready/RetrievalQuestions.tsx`), checked in the browser. A signed-in reader may choose "Save my answers to My Journey": the server action (`app/ready/work/path/actions.ts`) starts and submits a practice attempt and asks the `score-attempt` Edge Function to score it (ADR-010). Practice never counts towards milestones. Integration test (p) |
| `/ready/checks`, `/ready/checks/[slug]` | Assessed checks (ACA-03, ACA-05) | Dynamic (proxy refreshes the session) | Lists published checks (`assessed_checks()`) with the reader's state; `components/ready/AssessedCheckRunner.tsx` starts an attempt (`start_assessed_attempt`), submits, and forwards to `score-attempt`. Shows the score and next step, never the right answers, and names any badge the confirmation earned. Integration test (c) |
| `/case-studies`, `/case-studies/[slug]` | Scored case studies (CSE-01, CSE-03, CSE-05) | Dynamic (proxy refreshes the session) | `components/cases/CaseStudyRunner.tsx` plays the published definition in the browser; anyone can play. A signed-in reader may ask for a score, which stores the path (`submit_case_attempt`) and forwards to `score-attempt`. Shows a level for each rubric criterion, never which reasons counted. A content note offers start, summary or skip (`components/SupportNote.tsx` holds the UK support contacts); the debrief links decisions to published claims and lets a signed-in reader keep a private, unscored note (`CaseReflection.tsx`, CSE-04) |
| `/academy` | The Academy framework (ACA-12) | Dynamic (reads the session; proxy refreshes it) | The public framework from `academy_catalogue()`: five competencies, four levels, five ranks, the eight core badges and the separate Dreams & Nightmares achievements (catalogue-only). A signed-in reader sees their own state from `my_achievements()` (`lib/learning/academy.ts`, medallions in `components/academy/`). Nothing is awarded or edited here. Integration test (d) |
| `/studio/checks` | Assessed checks in the Studio | Dynamic, staff only | A senior editor imports held-out banks (JSON from the private content repository), checked first by `lib/learning/check-import.ts`, which refuses a bank with no recorded review; shows settings and bank sizes only |
| `/studio/cases` | Scored case studies in the Studio | Dynamic, staff only | A senior editor imports cases with their scoring keys (JSON from the private content repository), checked first by `lib/cases/case-import.ts`, and can withdraw one or feature one on the home page (HOME-04); never shows a key |
| `/studio/concepts` | Concept proposals (STU-08) | Dynamic, staff only | Any editor proposes a fictional concept or revises a proposal (`studio_propose_concept`); the editorial lead approves or rejects it with a reason (`studio_decide_concept`). The form limits are in `lib/studio/concepts.ts`. |
| `/studio/concepts/[id]` | Elements of a concept (STU-09) | Dynamic, staff only | Editors add, change and delete the tiered elements of an approved concept and see what each still needs (`studio_concept`, `studio_save_concept_element`). The form rules are in `lib/studio/concept-elements.ts` |
| `/studio/concepts/[id]/import` | Import a concept draft (DNX-01) | Dynamic, staff only | An editor picks a “concept-draft-v1” JSON file for an approved, empty concept and confirms reading each source. The server copies pages only from the publishers listed in `lib/studio/concept-import.ts`; text from other sites is pasted (`studio_import_concept_draft`) |
| `/studio/concepts/[id]/perspectives` | Perspectives and safeguards (STU-09) | Dynamic, staff only | Editors write the Dream, Nightmare and Dual use texts, may save them unfinished, and list the safeguards with who acts (`studio_save_concept_perspective`, `studio_save_concept_safeguard`). Sections and form rules are in `lib/studio/concept-perspectives.ts` |
| `/studio/concepts/[id]/panels` | Science panels (STU-09) | Dynamic, staff only | Editors write short science texts that cite the concept's elements (`studio_save_concept_panel`). The form rules are in `lib/studio/concept-panels.ts` |
| `/studio/concepts/[id]/images` | Images of a concept (STU-10) | Dynamic, staff only | Editors add an image with its provenance and rights record. An asset reviewer who did not add it answers seven checks. Editors choose the main image (`studio_concept_images`, private bucket `concept-images`, signed links) |
| `/studio/concepts/[id]/review` | Review and approval of a concept (STU-09) | Dynamic, staff only | Submit a finished concept, record its editorial, policy, second and external reviews, publish or withdraw it, take it back to draft, and see its history (`studio_concept_review`). Whose turn it is comes from `lib/studio/concept-review.ts` |
| `/journey` | My Journey | Dynamic (reads the session; proxy refreshes it) | The pathway map and milestone criteria for everyone; a signed-in reader also sees their own confirmed levels and earned badges with the evidence behind each (`my_progress()`, `my_achievements()`) and their saved lesson checks (`my_practice_record()`), latest result each |
| `/journey/next` | Next learning step (route handler) | Dynamic, `private, no-store` | For the home page card (HOME-02): an open re-check, else the first lesson without saved answers, else a check the reader can take, else the re-check that opens next (`lib/learning/next-step.ts`). Holds no email, id or score |
| `/studio/lessons` | Lesson checks | Dynamic, staff only | Shows whether each lesson's questions match the published version (`lib/learning/practice.ts` hashes them); a senior editor publishes them (`studio_import_practice_quizzes`). Answer keys stay in the database |
| `/studio/entities` (+ `/new`, `/studio/entities/[id]`) | ST-03 profiles | Dynamic, staff only | The entity list and editor (`studio_entities`, `studio_save_entity`) with claims, references and the review workflow; staff at `aal2` only. The list filters by state and names each profile's next step. The profile page shows the steps, whose turn it is and one next action (`lib/studio/workflow.ts` mirrors the database rules, which still decide); accepting a review also moves the profile on, and a profile changed after its review says so |
| `/universe/connections` | Connections (EP-17: CON-01 to CON-03) | Static, revalidated every 5 minutes | Robots grouped by capability class, built from published snapshots only (`lib/connections.ts`); list view first, SVG graph in a disclosure; anchors `#capability-<slug>` |
| `/observatory` | Observatory (EP-26; S-23, first slice) | Static, revalidated every 5 minutes | What changed by month (`published_changes()` and `corrections_log`), a status board, and coverage and gaps, including measurements whose published values differ, all with denominators (`lib/observatory.ts`). One page with in-page links, not `?tab=`, so it stays static |
| `/studio/models` | 3D models (EP-11 to EP-13) | Dynamic, staff only | Licence records, budget checks and review of real-robot models; a published model appears on its robot's profile and on `/licences` |
| `/studio/guide` | Staff guide | Staff only | Step-by-step paths for editors, senior editors and admins; can be opened before two-step verification is set up |
| `/studio/capabilities` | Capability classes (EP-17) | Dynamic, staff only | The class vocabulary with usage counts; senior editors add or rename classes (`studio_save_capability_node`). Draft profiles link capability claims to a class (`studio_link_capability`) |
| `/studio/import` | Profile import (EP-19) | Dynamic, editors only | Loads a prepared profile (`lib/studio/prepared-profiles.ts`, one per entry guide in `docs/editorial/`) or a pasted `profile-draft-v1` file as a draft with its sources, claims and quotes, in one transaction (`studio_import_entity_draft`). The editor opens the maker's page and confirms the quotes are on it (recorded in `editorial.source_read_confirmations`); the server copies the prepared page (`lib/studio/fetch-source.ts`: fixed addresses only, https, same-site redirects, 15 s and 3 MB limits) and checks every quote against that copy. Sites that refuse the copy need the lines pasted. A missing quote is named and nothing is saved. The importer is the author, so another editor reviews every claim |
| `/studio/sources` | ST-05 sources | Dynamic, staff only | Source list and snapshots (`studio_sources`, `studio_add_source_snapshot`) feeding the quote checks; senior editors correct a source's kind and its state-linked mark (`studio_set_source_kind`) |
| `/studio/reports` | Error-report inbox (DL38) | Dynamic, editors only | Readers' reports with the target profile and page (`studio_error_reports`); status changes with a note (`studio_set_error_report_status`); reporters are never identified |
| `/ready/cases`, `/ready/cases/[slug]` | RDY-07 readiness cases | Static | Fictional scenarios in `lib/readiness/cases.ts`: three decisions each with rubric feedback (strong / partly / risky) and a debrief (`components/ready/CaseRunner.tsx`); nothing stored or scored. Home and Conflict cases wait for counsel and policy review |
| `/ready/members`, `/ready/members/[slug]`, `/ready/members/cases/[slug]` | Early access (readiness content policy §9) | Dynamic, signed-in readers only (proxy `members` area + `requireMember`), noindex, not in sitemap | Text is **not in this repository**: it is read from `editorial.member_documents` through `member_documents()` / `member_document()`, which require an account and strip reviewers' notes. Parsed by `lib/readiness/members.ts`. Integration test (m) |
| `/studio/drafts`, `/studio/drafts/[slug]` (+ `/review`) | Early-access content in the Studio | Dynamic, staff only | A senior editor imports the JSON file from the private content repository; previews show reviewers' notes; `/review` downloads a Markdown copy for counsel |
| `/corrections` | Corrections log (DL38) | Static + ISR (300 s) | Reads `public.corrections_log`: dated corrections (public once the corrected version is published) and withdrawals with their reasons. Profiles show their own corrections. Publishing and withdrawing revalidate it |
| `/corrections/report` (+ `/sent`) | Report an error | Dynamic, not indexed | Optional profile (preselected with `?profile=slug`), optional page, description; honeypot field; per-visitor limit in memory. Calls `public.report_error`; goes to editors only. Editors triage at `/studio/reports` |
| `/future-robotics` | Other name for Dreams & Nightmares (DNM-02) | 308 redirect | To `/dreams-nightmares`, in `next.config.ts` |
| `/dreams-nightmares` | Dreams & Nightmares hub | ISR, 5 min | The published concepts, then the four labelled zones (dream, nightmare, mixed, safeguard) with the fiction banner and classification tiers (ADR-012) |
| `/dreams-nightmares/concepts/[slug]` | A published fictional concept (DNM-03) | ISR, 5 min; publishing revalidates it | From the approved copy (`published_concept`): what is real, Dream, Nightmare with its safeguards, Dual use, science panels. `/card` is its share card with the fiction label (DNM-06) |
| `/dreams-nightmares/images/[name]` | Images of published concepts | Dynamic, browsers keep them for an hour | Reads the private bucket `concept-images` as a visitor, so anything not published is a 404 |
| `/health` | Health check (OBS-02) | Dynamic, `no-store` | `{status, database: ok / unreachable / not_configured, commit, checkedAt}`; 503 when the database cannot be read. One probe per 30 s (`lib/ops/health.ts`) |
| `/version.json` | Build identity (ADR-017) | Static | `{commit, builtAt}` for the live-site check |
| `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/opengraph-image` | Search and sharing | Generated | `/studio`, `/auth`, `/profile` disallowed; sitemap lists public pages and published profiles (hourly); social card with the Ikarus AI Labs icon. Canonical addresses use `NEXT_PUBLIC_SITE_URL` (fallback: the live address) |
| `/auth/sign-up` | S-26 sign-up, steps 1 to 3 | Dynamic | Age screen → email + terms → 6-digit code (see below) |
| `/auth/sign-in` | S-25 sign-in | Dynamic | Email → 6-digit code (or the magic link in the same email). Neutral response whether or not the account exists. `?next=` (sanitised), `?error=link` |
| `/auth/callback` | S-27 callback (route handler) | Dynamic | Magic-link landing: `?code=` (PKCE) or `?token_hash=&type=`. Success → `next` (query, then the `auth_next` cookie, then `/profile`); failure → `/auth/sign-in?error=link` |
| `/auth/sign-out` | Sign out | Dynamic | GET shows a button; only the POST server action signs out (`app/auth/sign-out/actions.ts`) |
| `/profile` | S-24 profile | Dynamic, `private, no-store` | Signed-in email, analytics opt-out (`set_analytics_opt_out`), display and motion settings (PRF-03: reduce motion, prefer 2D, text size; `set_my_preferences`, mirrored in `localStorage` and applied by an inline `<head>` script before first paint; cleared on sign-out), sign out; **Download my data** (`export_my_data`, saved as `my-data-YYYY-MM-DD.json`, once an hour) and **Delete my account** (type DELETE; `delete_my_account`, 14-day grace window, then `/auth/deleted`). No public profile, display name or username (AUTH-06). Integration test (d) |
| `/privacy#complaint` | PRF-07 complaint form | Static page, server action | No account needed; honeypot and per-visitor limit; `submit_dp_complaint` returns the reference shown as the acknowledgement of receipt |
| `/studio` | ST-01 dashboard | Dynamic | Staff at `aal2` only. The "Profiles in review" queue with pending-claim counts (`studio_entities`); and "Due re-verifications" (`studio_reverification_queue`: published claims overdue or due within 60 days, earliest first) |
| `/studio/mfa` | Staff MFA (AUTH-07) | Dynamic | TOTP enrolment (QR as a base64 SVG data URI plus the key as text) or a code challenge; raises the session to `aal2` |
| `/studio/admin/accounts` | ST-16 accounts and data rights (AUTH-08, AUTH-05) | Dynamic, admin at `aal2` | Tabs: complaints and rights requests with statutory deadlines and overdue flags (`admin_dp_requests`), forward-only status with outcome and extension (`admin_update_dp_request`), log email/post requests, erase on request (confirm dialog); underage removal by email and reason (`find_account_by_email` → `remove_underage_account`). Integration test (r) |
| `/studio/admin/roles` | ST-15 staff roles (AUTH-04) | Dynamic | Admin at `aal2` only. Staff directory (`staff_directory()`), grant/change (`find_account_by_email` → `grant_staff_role`) and revoke (`revoke_staff_role`), each confirmed in a native modal `<dialog>` |
| `/about`, `/methods`, `/privacy` (`#analytics`, `#complaint`), `/content-policy`, `/accessibility`, `/licences`, `/terms` | S-28 to S-35 trust pages | Static (`/licences` revalidates) | Each one carries a visible "Draft" note. `/methods` is written in full (TRU-02): how a profile is checked, maturity rules, confidence, kinds of source, autonomy, re-checks, how futures and fiction are labelled (DNM-10, `lib/dreams/labels.ts`) and a glossary (`lib/profile/method-rules.ts`), both tested against the migrations. `/licences` lists each published 3D model's licence |
| `/licences/open-source` | Open-source notices (TRU-06) | Static, once per build | Every production package with its version and licence, plus `/licences/open-source.txt` with the full texts. `tools/open-source-notices.mjs` makes both from the installed packages at the start of `pnpm build`; they are not committed |
| any other path | S-90 404 | Static | Plain not-found page |

**Shell.** Layout with `lang="en-GB"`, a skip link (the first tab stop, targeting `main#main-content`), a header with the typeset wordmark and primary nav (`aria-current` on the current page), and a footer with every trust link, the non-affiliation line, the re-verification line and the endorsement lock-up ("an Ikarus AI Labs initiative").

**Age screen (ADR-015).**
- There are three labelled numeric fields (Day, Month, Year). Nothing is pre-filled, there is no yes/no question, and the copy gives no hint of the cut-off.
- A server action (`app/auth/sign-up/actions.ts`) validates the input with zod and computes the outcome server-side (`lib/age-screen.ts`). It uses the same rules as `account.record_age_screen`: today in Europe/London, Postgres-style 29 February clamping, future dates and ages over 120 count as invalid.
- The date of birth is never logged, put in a cookie or returned to the browser. It is sent to one place only: the `record_age_screen` RPC, and only when Supabase is configured. That database function stores the outcome, not the date.
- An under-18 outcome shows a neutral message: "We can't create an account for you. You can still read public pages." It also sets a 24-hour cookie that holds no identifier (`age_screen_hold=1`, path `/auth`). Coming back to the page during that time shows the same message. No session is created.
- An adult outcome without Supabase shows a "not configured" state. With Supabase, the passed screen's id (an opaque UUID, never the date of birth) goes into the `signup_age_screen` cookie: HttpOnly, Secure in production, SameSite=Lax, path `/auth`, 30 minutes, matching the database's freshness check. The page moves to step 2.
- The page says plainly that the screen does not verify age.

**Sign-up steps 2 and 3 (AUTH-01).**
- Step 2: email, a required "I agree to the terms and the privacy notice" checkbox (unticked by default), and the statistics notice with an opt-out link to `/privacy#analytics` (#DL163: an opt-out, not a consent box).
- `signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: <origin>/auth/callback, data: { age_screen_id, consents: { terms_and_privacy: true, analytics: true } } } })`. The database trigger refuses sign-up without a passed, unused, fresh screen or without `terms_and_privacy = true`, and refuses unknown consent keys. `analytics: true` means "notice shown, no objection"; the person can object later on `/profile`. A refusal shows "Start again".
- Step 3: the 6-digit code → `verifyOtp({ email, token, type: 'email' })` → `/profile`. Errors are neutral ("That code did not work…"). The sign-up cookie is cleared after sign-in.
- Focus moves to each step's heading; failed submits focus an error summary (`ErrorSummary` in `@platform/ui`) whose links go to the fields.

**Sign-in (#DL98).** Email codes or magic links only; no passwords. `shouldCreateUser: false`, and the response is the same whether or not the address has an account (only a rate-limit message differs). After any sign-in the app calls `cancel_pending_deletion()` (signing in during the deletion grace window cancels it).

**`proxy.ts` (Next 16's replacement for `middleware.ts`).** Exports `proxy(request)` and a `matcher` of `/auth/**`, `/profile/**`, `/studio/**`, `/ready/members/**`, `/ready/checks/**`, `/journey`, `/journey/next` and `/academy` (the last three only refresh the session; they are open to everyone); other public pages are not matched, so they stay static and cost no Auth round trip. It refreshes the Supabase session cookies (@supabase/ssr `getAll`/`setAll` pattern; cookies are copied onto redirects) and applies `lib/auth/gate.ts`:
- `/profile/**`: no session → `/auth/sign-in?next=…`.
- `/studio/**`: no session → sign-in; not staff (`my_staff_roles()` empty) → `/profile`; staff at `aal1` → `/studio/mfa?next=…`; `/studio/mfa` itself needs staff at any level.
- Pages repeat these checks server-side (`lib/auth/studio.ts`), and the database enforces them again (every staff privilege needs `aal2`).
- Without Supabase env vars the proxy is a no-op and the pages show "Service not configured".

**Redirect safety.** `next` is accepted only as a same-origin relative path: no scheme, no `//`, no backslashes, no control characters, never `/auth/*` (`lib/auth/redirect.ts`).

**Staff MFA recovery.** There are no recovery codes in this slice. A staff member who loses their authenticator asks an admin; the admin removes the factor in the Supabase dashboard (Authentication → Users → the user → MFA factors) after confirming identity out of band, and the person enrols again on `/studio/mfa`.

**Database types.** `createServerClient<Database>` uses `packages/content-schema/src/database.types.ts`, imported type-only through `lib/supabase/types.ts` (a relative path, so the web app needs no new workspace dependency). CI regenerates the file with `pnpm --filter @platform/content-schema run gen:types` (`supabase gen types typescript --local --schema public`). RPC results are still parsed defensively (`lib/auth/staff.ts`).

**Security headers** (`next.config.ts`): CSP baseline (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'self'`; Supabase origin added to `connect-src`/`img-src` only when configured), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, payment, usb denied), `X-Frame-Options: DENY`, HSTS, COOP.

## Environment variables

| Variable | Required | Use |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | No | Supabase project URL. If it is missing, the app runs in "not configured" mode |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Anon (publishable) key. The service-role key is never used in the web runtime |
| `NEXT_PUBLIC_SITE_URL` | No | Origin for magic-link redirects (`<origin>/auth/callback`). Without it the request's Host header is used; Supabase only honours URLs on its redirect allow list |
| `NEXT_PUBLIC_PRODUCT_NAME` | No | A neutral working title shown instead of the default product name (closed beta, PRD-06). Read at build time; invalid values are ignored. See `docs/release/runbook.md` |
| `BUILD_COMMIT` | No | Commit reported by `/version.json` and `/health`. Falls back to `GITHUB_SHA`, then `git rev-parse HEAD` at build time |
| `MAILPIT_URL` | Integration e2e only | Mailpit base URL (default `http://127.0.0.1:54324`) |
| `E2E_BASE_URL` | Integration e2e only | App URL (default `http://127.0.0.1:3000`; must match Supabase `site_url`) |

`NEXT_PUBLIC_*` values are read at build time for static pages. Set them before `next build`, or `/universe` stays on the "no data source" state until it next regenerates.

CI builds and runs e2e **without** these variables, so every page must work without them.

## Scripts

```
pnpm --filter @platform/web dev         # next dev
pnpm --filter @platform/web build       # next build --webpack
pnpm --filter @platform/web start       # node server.js (the Hostinger entry file; PORT, default 3000)
pnpm --filter @platform/web lint        # eslint . (eslint-config-next flat config + product-name rule)
pnpm --filter @platform/web typecheck   # tsc --noEmit
pnpm --filter @platform/web test        # vitest run (lib/**/*.test.ts)
pnpm --filter @platform/web e2e         # playwright test (needs a prior build; starts `pnpm start`)
pnpm --filter @platform/web e2e:integration  # playwright.integration.config.ts: e2e-integration/*.spec.ts against local Supabase
```

## Tests

- **Unit (Vitest, `lib/**/*.test.ts`):** age screen, auth helpers (redirects, cookies, gate, MFA, staff parsing), evidence snapshots, Universe filters and Compare, readiness content (bands, work, path, cases, members), learning (Academy, assessed checks, practice), preferences, and the operations helpers (log scrubbing, the logging fetch, health).
- **End-to-end without a backend (`e2e/`, Playwright + axe):** axe (WCAG 2.2 AA tags) on every route in `e2e/routes.ts`, security headers, keyboard and skip link, the age screen, the phone menu with and without JavaScript, the explorer (hotspots, 2D, shared links), `/health`, and LCP/CLS on six key routes with a throttled phone profile (`e2e/web-vitals.spec.ts`).
- **End-to-end against a real Supabase (`e2e-integration/`):** sign-up with the code read from Mailpit, sign-in, profile settings, Studio MFA, roles, authoring and publishing, Universe search and Compare links, assessed checks and scoring, data rights, and `/health`. Runs serially with no retries (Supabase sends one email per address per minute).
- **CI also runs** the JavaScript budget (`tools/bundle-budget.mjs`: 170 KB gzip per page, no three.js or zod at start) and the third-party origin check after the build.
- **packages/ui:** Vitest and Testing Library (jsdom) tests for every component.

**Observability (OBS-01).** `server.js` sets an `x-request-id` on every response and writes one JSON access line per request (no IP, user agent, cookies or query string). The server-side Supabase clients log each failed call once through `lib/ops/supabase-fetch.ts`, and `instrumentation.ts` logs unexpected render, action and route errors with Next's digest. Everything goes through `lib/ops/log.ts`, which scrubs personal data; nothing is sent to a third party.

## Deferred (not in this slice)

- Anonymous sessions (AUTH-03) and the optional sign-up choices (reminders, learning-gain study).
- Per-request CSP nonces. `script-src` still includes `'unsafe-inline'` because Next's inline bootstrap scripts need it on static pages. Tightening this is the Stage 2 nonce spike (architecture_overview.md §9.2).
- Profile tabs other than settings, data export, account deletion and erasure requests; MFA recovery codes; the Studio dashboard's placeholder sections.
- `/api/csp-report` endpoint and CSP reporting.
- The case-study library, the Observatory, and the D&N concept pages beyond the hub. The primary nav lists only routes that exist.
- Mobile bottom tab bar (§5.1). On small screens the primary nav folds behind a Menu button (shown open when JavaScript is off).
- Self-hosted Inter and IBM Plex Mono (pending the font licence check, #DL141). System font stacks are used meanwhile.
- A theme setting. The tokens support `data-theme`, but only the dark theme is offered. Reduced motion, prefer 2D and text size are settings on `/profile`.
- The analytics opt-out for signed-out visitors; no analytics are collected yet. Signed-in learners have the opt-out on `/profile`.
- i18n message catalogue. Copy is inline English (en-GB) for now.
- Token build pipeline (Style Dictionary), the contrast validator and the lint rules for raw colours and banned icons (design_system.md §9.3).
