# TokTrim Architecture

## System overview

```mermaid
flowchart TD
  U[Browser: Next.js / React UI] -->|plain-English text| I[POST /api/intake]
  I --> V[Zod request validation + Upstash guardrails]
  V -->|bounded request| G[Gemini]
  G --> P[Parse, Zod-validate, sanitize catalog values]
  P -->|draft + inferred fields| U
  U -->|review/edit, then submit| C[Deterministic cost engine]
  C --> R[Results and recommendations]
  R -->|optional lead| L[POST /api/leads]
  L -->|validate + rate-limit| DB[(PostgreSQL: leads)]
  L --> E[Resend email, best-effort]
  R -->|share workload| S[POST /api/reports]
  S -->|validate + recalculate + allowlist| DB
  DB -->|opaque slug| U
  U -->|GET /r/[slug]| Q[Server-rendered public report]
  Q -->|slug lookup| DB
```

## Request and data flow

1. The home page sends plain-English input to `POST /api/intake`. The route checks the request, applies shared abuse/spend guardrails, and calls Gemini only for structured extraction—not pricing or savings. Its output is parsed and validated against the model/provider/task catalog, limited to 1–8 lines, sanitized, and returned with inferred-field markers. The browser loads this as a draft; the user reviews and edits it before submitting.
2. The browser calculates the visible result with `src/lib/cost-engine.ts`, a deterministic function using `src/lib/pricing.ts` and `src/lib/tiers.ts`. Recommendations and savings are estimates from listed prices and documented assumptions, not invoice reconciliation or guaranteed quality.
3. Lead submission goes to `POST /api/leads`: the route validates fields and limits, rate-limits, inserts private details into `public.leads`, then attempts a Resend email. Email delivery is awaited with an 8-second timeout but is best-effort: a saved lead still returns HTTP 201 if email is unconfigured or fails.
4. Sharing sends workload lines to `POST /api/reports`. The server validates and recalculates them, serializes an explicit public allowlist, and stores a JSONB snapshot in `public.report_snapshots` under a random 32-character slug. `GET /r/[slug]` loads and renders that snapshot with `noindex` metadata and a dynamic Open Graph/X image; unknown slugs use Next.js `notFound()`, while database errors show an unavailable fallback. `GET /api/reports/[slug]` is the JSON lookup. Public snapshots omit lead contact fields, notes, IPs, and headers, but user-entered workload labels are retained—do not put sensitive data in them.

Workload drafts also persist in browser `localStorage` and a `?w=` URL parameter. This is client-side convenience, not server storage or an account system.

## Stack choices

- **Next.js 16 App Router** combines React pages, server-rendered share pages, metadata/image routes, and typed route handlers in one deployable application. React provides the interactive form and results UI.
- **TypeScript 5** makes workload, report, and API contracts easier to maintain across client and server. TypeScript types disappear at runtime, so Zod validates untrusted HTTP and LLM data.
- **PostgreSQL** stores leads and report snapshots. The app uses the server-only `pg` package and `DATABASE_URL`; Supabase migrations define the tables, RLS, and indexes, and revoke direct access from public/anonymous/authenticated database roles. The app does not use a Supabase browser client for these writes.
- **Upstash Redis** provides shared atomic rate-limit and spend reservations in production; development can use in-memory stores. **Gemini** extracts workload fields, and **Resend** sends lead email. The cost engine remains ordinary deterministic TypeScript.
- **Tailwind CSS 4** styles the UI; **Vitest** runs the automated test suite.

## LLM bounds and secret handling

`POST /api/intake` accepts a trimmed description of 1–2,000 characters, requests JSON, caps output at 2,048 tokens, and aborts the Gemini request after 15 seconds. Zod and catalog sanitization reject invalid output before it reaches the form; the UI preserves manual entry and does not calculate from failed AI output. Intake allows 10 requests per IP per 60 seconds and reserves estimated worst-case Gemini cost against a hard $5 per UTC day. Production guardrails fail closed if their shared backend is unavailable. These are request/provider bounds, not a guarantee of total page latency or actual invoice reconciliation.

`GEMINI_API_KEY`, `DATABASE_URL`, `RESEND_API_KEY`, and Upstash credentials belong only in server environment variables. Never expose them through `NEXT_PUBLIC_*` or browser code. Public report access is intentionally available by slug; no user authentication or organization tenancy is implemented.

## Scaling to 10,000 reports/day

That volume is not load-tested or guaranteed by the current repository. Before targeting it:

- Load-test burst traffic and define latency/error SLOs; average daily volume alone does not size peak concurrency.
- Add distributed rate limits, quotas, and idempotency to report creation; unlike intake and lead routes, `/api/reports` currently has no rate limiter.
- Revisit database connections: `src/lib/postgres.ts` allows up to five connections per process, which can multiply across serverless instances. Use a properly sized Supabase pooler, cap concurrency, and test connection exhaustion and query plans.
- Cache public slug reads and generated share metadata at the CDN where appropriate; retain the allowlist and API 404/503 plus page not-found/unavailable behavior. Define snapshot retention/deletion and monitor table growth.
- Move email delivery to a durable queue if request latency or retries become material. Add dashboards and alerts for database pool saturation, report failures, limiter/ledger health, Gemini timeouts, and daily spend.
