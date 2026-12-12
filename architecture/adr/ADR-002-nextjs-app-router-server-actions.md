# ADR-002: Next.js 16 App Router, Cache Components and server actions as BFF

**Date:** 2026-12-10 · **Status:** Accepted · Stage 1 — approved 2026-12-10 (revision 2.5)
**Related:** [architecture_overview.md](../architecture_overview.md) §3, §7.1–7.2, §13 · ADR-003, ADR-010, ADR-014

## Context
- The product is mostly static evidence pages with small dynamic islands (progress, saved items) and a staff back office.
- The adopted stack is Next.js 16.x with React 19 (brief §14; #DL44). Next.js **16.4 (6 Oct 2026)** ships React **19.3** and calls Cache Components "the best choice for every Next.js app", to become the default in Next.js 17 ([Next.js 16.4](https://nextjs.org/blog/next-16-4), accessed 2026-12-10).
- Next 16 replaces middleware with `proxy.ts` and uses async params ([Next.js 16](https://nextjs.org/blog/next-16), accessed 2026-12-10).
- Supabase warns that static rendering can cache user metadata across anonymous users (concern C38; [Supabase anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous), accessed 2026-12-10).

## Decision
- Use the **App Router** with React Server Components and **Cache Components** (`'use cache'`, `cacheTag`) for all published content. Revalidate by tag on each publication event.
- Any component that reads cookies or session data renders **dynamically** inside a Suspense boundary and never inside a cached scope (lint rule and review checklist).
- **Server actions are a thin backend-for-frontend.** They verify the session (`getUser()`), validate input with zod, apply rate limits and call the Data API (user JWT) or an Edge Function. They hold **no privileged database credentials** and never compute scores.
- `/studio/**` lives in the same app, rendered fully dynamically, `noindex`, and requires a staff role with MFA (`aal2`), checked in `proxy.ts` **and** again in every editorial RPC.
- An OG-image route renders share cards with burned-in fiction and AI labels (ADR-012).

## Consequences
- **Positive:** fast, cheap public reads; one deployment; types shared end-to-end.
- **Negative:** cache scope discipline is a correctness and security concern and must be tested (overview §13). Cache Components semantics may shift towards Next 17. Nonce-based CSP is not available on cached pages (overview §9.2).
- Studio in the same app enlarges the public app's attack surface; mitigated by server-side checks and role/MFA enforcement in the database.

## Alternatives considered
- **Pages Router / classic ISR:** older model; rejected.
- **Separate Studio app:** stronger isolation and smaller public bundle, but duplicated auth and UI; kept as a fallback (decision A2).
- **Fully static export + client-side Supabase:** cannot do server-side scoring or protect keys; rejected.
- **API routes instead of server actions:** acceptable for webhooks (`/api/revalidate`, `/api/csp-report`); server actions preferred for form flows.

## Links
Overview §7, §13, §23 (A2) · technical_feasibility.md (internal) · revised_product_brief.md (internal) §14
