# apps/web (`@platform/web`)

The Next.js 16 App Router web app: the public site (robot profiles, Robotics Universe, the 3D explorer, readiness and Academy), the Profile with data rights, sign-in, and the staff Studio. It uses the design-system package `@platform/ui` (`packages/ui`), which the app compiles from source (`transpilePackages`).

The product name is never typed into source code. It comes from `brand.productName` in `packages/ui/src/tokens/brand.ts`. A lint rule fails the build if the literal name or the former provisional name appears anywhere else (tests and e2e specs are exempt).

## What works

| Route | Screen | Rendering | Notes |
|---|---|---|---|
| `/` | S-01 Home | Static + ISR (300 s) | Featured published robots, the three readiness pathways with missions, and the trust lines; publishing revalidates it |
| `/universe` | S-02 Browse (first cut) | Static + ISR (300 s) | Lists rows from the `public.evidence_profiles` view when Supabase env vars are set. Without them it shows an empty state that says there is no data source |
| `/universe/category/[code]` | Category guide | Static + ISR (300 s) | Robots placed by reviewed kind-of-work tags (`lib/universe/categories.ts`), with category art and the tagged claims |
| `/universe/[slug]` | Evidence profile | Static + ISR (300 s) | Maturity, deployment status, evidence mix, property table, every claim with its quote and source, corrections; publishing revalidates it |
| `/explore` | 3D explorer | Static | Client `Explorer` from `packages/viewer3d`: two illustrative models with hotspots, viewpoints, keyboard control and a 2D fallback |
| `/ready` | RDY-01 Be ready hub (Revision 2.8) | Static + ISR (300 s) | The three readiness areas; "How close is it?" counts published robots per band (deployed / piloted / only demonstrated, `lib/readiness/bands.ts`); boundaries. Publishing revalidates it |
| `/ready/demo-or-deployment` | RDY-04 "Demo or deployment?" (CSC-02, HOME-01) | Static + ISR (300 s) | One published robot at a time: the reader picks a band, then sees the reviewed deployment status and use-related claims with quotes. Client component; nothing stored or scored |
| `/ready/work` | RDY-02 Work and career (first cut) | Static + ISR (300 s) | Twelve kinds of work (`lib/readiness/work.ts`, mirroring `util.work_task_groups()`); for each, the published robots with a claim tagged with it, counted by band, the furthest band, and the tagged claims with quotes. Describes robots, never people or jobs. Publishing revalidates it |
| `/ready/work/path`, `/ready/work/path/[lesson]` | RDY-03 Work and career learning path | Static (5 lessons, `generateStaticParams`) | Lessons in `lib/readiness/work-path.tsx`, written to the readiness content policy; two retrieval questions each (`components/ready/RetrievalQuestions.tsx`), checked in the browser. A signed-in reader may choose "Save my answers to My Journey": the server action (`app/ready/work/path/actions.ts`) starts and submits a practice attempt and asks the `score-attempt` Edge Function to score it (ADR-010). Practice never counts towards milestones. Integration test (p) |
| `/ready/checks`, `/ready/checks/[slug]` | Assessed checks (ACA-03, ACA-05) | Dynamic (proxy refreshes the session) | Lists published checks (`assessed_checks()`) with the reader's state; `components/ready/AssessedCheckRunner.tsx` starts an attempt (`start_assessed_attempt`), submits, and forwards to `score-attempt`. Shows the score and next step, never the right answers, and names any badge the confirmation earned. Integration test (c) |
| `/academy` | The Academy framework (ACA-12) | Dynamic (reads the session; proxy refreshes it) | The public framework from `academy_catalogue()`: five competencies, four levels, five ranks, the eight core badges and the separate DREAMS & NIGHTMARES achievements (catalogue-only). A signed-in reader sees their own state from `my_achievements()` (`lib/learning/academy.ts`, medallions in `components/academy/`). Nothing is awarded or edited here. Integration test (d) |
| `/studio/checks` | Assessed checks in the Studio | Dynamic, staff only | A senior editor imports held-out banks (JSON from the private content repository); shows settings and bank sizes only |
| `/journey` | My Journey | Dynamic (reads the session; proxy refreshes it) | The pathway map and milestone criteria for everyone; a signed-in reader also sees their own confirmed levels and earned badges (`my_progress()`, `my_achievements()`) and their saved lesson checks (`my_practice_record()`), latest result each |
| `/studio/lessons` | Lesson checks | Dynamic, staff only | Shows whether each lesson's questions match the published version (`lib/learning/practice.ts` hashes them); a senior editor publishes them (`studio_import_practice_quizzes`). Answer keys stay in the database |
| `/studio/entities` (+ `/new`, `/studio/entities/[id]`) | ST-03 profiles | Dynamic, staff only | The entity list and editor (`studio_entities`, `studio_save_entity`) with claims, references and the review workflow; staff at `aal2` only |
| `/studio/sources` | ST-05 sources | Dynamic, staff only | Source list and snapshots (`studio_sources`, `studio_add_source_snapshot`) feeding the quote checks |
| `/studio/reports` | Error-report inbox (DL38) | Dynamic, editors only | Readers' reports with the target profile and page (`studio_error_reports`); status changes with a note (`studio_set_error_report_status`); reporters are never identified |
| `/ready/cases`, `/ready/cases/[slug]` | RDY-07 readiness cases | Static | Fictional scenarios in `lib/readiness/cases.ts`: three decisions each with rubric feedback (strong / partly / risky) and a debrief (`components/ready/CaseRunner.tsx`); nothing stored or scored. Home and Conflict cases wait for counsel and policy review |
| `/ready/members`, `/ready/members/[slug]`, `/ready/members/cases/[slug]` | Early access (readiness content policy §9) | Dynamic, signed-in readers only (proxy `members` area + `requireMember`), noindex, not in sitemap | Text is **not in this repository**: it is read from `editorial.member_documents` through `member_documents()` / `member_document()`, which require an account and strip reviewers' notes. Parsed by `lib/readiness/members.ts`. Integration test (m) |
| `/studio/drafts`, `/studio/drafts/[slug]` (+ `/review`) | Early-access content in the Studio | Dynamic, staff only | A senior editor imports the JSON file from the private content repository; previews show reviewers' notes; `/review` downloads a Markdown copy for counsel |
| `/corrections` | Corrections log (DL38) | Static + ISR (300 s) | Reads `public.corrections_log`: dated corrections (public once the corrected version is published) and withdrawals with their reasons. Profiles show their own corrections. Publishing and withdrawing revalidate it |
| `/corrections/report` (+ `/sent`) | Report an error | Dynamic, not indexed | Optional profile (preselected with `?profile=slug`), optional page, description; honeypot field; per-visitor limit in memory. Calls `public.report_error`; goes to editors only. Editors triage at `/studio/reports` |
| `/dreams-nightmares` | DREAMS & NIGHTMARES hub | Static | The four labelled zones (dream, nightmare, mixed, safeguard) with the fiction banner and classification tiers; no concept content yet (ADR-012) |
| `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/opengraph-image` | Search and sharing | Generated | `/studio`, `/auth`, `/profile` disallowed; sitemap lists public pages and published profiles (hourly); social card with the Ikarus AI Labs icon. Canonical addresses use `NEXT_PUBLIC_SITE_URL` (fallback: the live address) |
| `/auth/sign-up` | S-26 sign-up, steps 1 to 3 | Dynamic | Age screen → email + terms → 6-digit code (see below) |
| `/auth/sign-in` | S-25 sign-in | Dynamic | Email → 6-digit code (or the magic link in the same email). Neutral response whether or not the account exists. `?next=` (sanitised), `?error=link` |
| `/auth/callback` | S-27 callback (route handler) | Dynamic | Magic-link landing: `?code=` (PKCE) or `?token_hash=&type=`. Success → `next` (query, then the `auth_next` cookie, then `/profile`); failure → `/auth/sign-in?error=link` |
| `/auth/sign-out` | Sign out | Dynamic | GET shows a button; only the POST server action signs out (`app/auth/sign-out/actions.ts`) |
| `/profile` | S-24 profile (minimal) | Dynamic, `private, no-store` | Signed-in email, analytics opt-out (`set_analytics_opt_out`), sign out; **Download my data** (`export_my_data`, saved as `my-data-YYYY-MM-DD.json`, once an hour) and **Delete my account** (type DELETE; `delete_my_account`, 14-day grace window, then `/auth/deleted`). No public profile, display name or username (AUTH-06). Integration test (d) |
| `/privacy#complaint` | PRF-07 complaint form | Static page, server action | No account needed; honeypot and per-visitor limit; `submit_dp_complaint` returns the reference shown as the acknowledgement of receipt |
| `/studio` | ST-01 dashboard | Dynamic | Staff at `aal2` only. The "Profiles in review" queue with pending-claim counts (`studio_entities`); the due re-verifications section still says "Not built yet" until re-verification schedules exist |
| `/studio/mfa` | Staff MFA (AUTH-07) | Dynamic | TOTP enrolment (QR as a base64 SVG data URI plus the key as text) or a code challenge; raises the session to `aal2` |
| `/studio/admin/accounts` | ST-16 accounts and data rights (AUTH-08, AUTH-05) | Dynamic, admin at `aal2` | Tabs: complaints and rights requests with statutory deadlines and overdue flags (`admin_dp_requests`), forward-only status with outcome and extension (`admin_update_dp_request`), log email/post requests, erase on request (confirm dialog); underage removal by email and reason (`find_account_by_email` → `remove_underage_account`). Integration test (r) |
| `/studio/admin/roles` | ST-15 staff roles (AUTH-04) | Dynamic | Admin at `aal2` only. Staff directory (`staff_directory()`), grant/change (`find_account_by_email` → `grant_staff_role`) and revoke (`revoke_staff_role`), each confirmed in a native modal `<dialog>` |
| `/about`, `/methods`, `/privacy` (`#analytics`, `#complaint`), `/content-policy`, `/accessibility`, `/licences`, `/corrections`, `/terms` | S-28 to S-35 trust pages | Static | Skeletons. Each one carries a visible "Draft" note |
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

**`proxy.ts` (Next 16's replacement for `middleware.ts`).** Exports `proxy(request)` and a `matcher` of `/auth/:path*`, `/profile/:path*` and `/studio/:path*`; public pages are not matched, so they stay static and cost no Auth round trip. It refreshes the Supabase session cookies (@supabase/ssr `getAll`/`setAll` pattern; cookies are copied onto redirects) and applies `lib/auth/gate.ts`:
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
| `MAILPIT_URL` | Integration e2e only | Mailpit base URL (default `http://127.0.0.1:54324`) |
| `E2E_BASE_URL` | Integration e2e only | App URL (default `http://127.0.0.1:3000`; must match Supabase `site_url`) |

`NEXT_PUBLIC_*` values are read at build time for static pages. Set them before `next build`, or `/universe` stays on the "no data source" state until it next regenerates.

CI builds and runs e2e **without** these variables, so every page must work without them.

## Scripts

```
pnpm --filter @platform/web dev         # next dev
pnpm --filter @platform/web build       # next build (Turbopack)
pnpm --filter @platform/web start       # next start -p 3000
pnpm --filter @platform/web lint        # eslint . (eslint-config-next flat config + product-name rule)
pnpm --filter @platform/web typecheck   # tsc --noEmit
pnpm --filter @platform/web test        # vitest run (lib/**/*.test.ts)
pnpm --filter @platform/web e2e         # playwright test (needs a prior build; starts `pnpm start`)
pnpm --filter @platform/web e2e:integration  # playwright.integration.config.ts: e2e-integration/*.spec.ts against local Supabase
```

## Tests

- **Unit (Vitest):** `lib/age-screen.test.ts` covers the 18th-birthday boundary (exactly today, the day before, the day after), leap-day birthdays, a "today" of 29 February, future dates, impossible dates, the 120-year limit, the input schema and the Europe/London date. `lib/evidence-profiles.test.ts` covers defensive parsing of view rows.
- **E2E (Playwright, Chromium):**
  - axe with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` on every route, including the 404
  - home shows the product name, endorsement line and trust links
  - security headers are present
  - skip link works from the keyboard
  - age screen: neutral fields; under-18 neutral message; re-entry hold; adult without a service gives "not configured"; future-date and malformed-input validation
  - the a11y sweep also covers `/auth/sign-in`, `/auth/sign-out`, `/profile`, `/studio`, `/studio/mfa` and `/studio/admin/roles` in "not configured" mode
- **Unit (auth helpers):** `lib/auth/redirect.test.ts` (open-redirect cases), `cookies.test.ts` (cookie options, UUID check), `validation.test.ts` (terms required, metadata keys, email and code), `gate.test.ts` (route decisions), `staff.test.ts` (RPC parsing, error mapping), `mfa.test.ts` (QR data URI, factors), `origin.test.ts`.
- **Integration (Playwright, `e2e-integration/`, needs `supabase start`):** full sign-up with the code read from Mailpit; wrong code; under-18 creates no auth user and no email; learner sign-in, analytics opt-out round trip, Studio refused, sign out; neutral sign-in response; safe `next`; bad magic link; editor at `aal1` → `/studio/mfa` → TOTP (computed in-test, RFC 6238) → `/studio`; staff-nomfa enrolment (QR + key → verify); admin roles page and confirm dialog; axe on every auth, profile and Studio state. Runs serially with no retries (Supabase sends one email per address per minute).
- **packages/ui:** Vitest and Testing Library (jsdom) tests for every component.

## Deferred (not in this slice)

- Anonymous sessions (AUTH-03) and the optional sign-up choices (reminders, learning-gain study).
- Per-request CSP nonces. `script-src` still includes `'unsafe-inline'` because Next's inline bootstrap scripts need it on static pages. Tightening this is the Stage 2 nonce spike (architecture_overview.md §9.2).
- Profile tabs other than settings, data export, account deletion and erasure requests; MFA recovery codes; the Studio dashboard's placeholder sections, content-policy flags and external review records.
- `/api/csp-report` endpoint and CSP reporting.
- Search and filters in `/universe`, the case-study library, the Observatory, and the D&N concept pages beyond the hub. The primary nav lists only routes that exist.
- Mobile bottom tab bar and menu drawer (§5.1). The header nav wraps on small screens for now.
- Self-hosted Inter and IBM Plex Mono (pending the font licence check, #DL141). System font stacks are used meanwhile.
- Theme and reduced-motion user settings. The tokens support `data-theme` and `data-motion`, but nothing sets them yet; the OS preferences apply.
- The analytics opt-out for signed-out visitors; no analytics are collected yet. Signed-in learners have the opt-out on `/profile`.
- i18n message catalogue. Copy is inline English (en-GB) for now.
- Token build pipeline (Style Dictionary), the contrast validator and the lint rules for raw colours and banned icons (design_system.md §9.3).
