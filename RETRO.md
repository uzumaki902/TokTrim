# Retrospective — tok-trim

## 1. Hardest Bugs & How We Resolved Them

### Silent `503` (`REPORT_STORE_UNAVAILABLE`) & `SELF_SIGNED_CERT_IN_CHAIN` on `POST /api/reports`

- **Symptom:** Creating a shareable `/r/<slug>` snapshot on Vercel failed with `503 REPORT_STORE_UNAVAILABLE` and no actionable error in the UI or initial logs, while unit tests passed against mocked stores.
- **Root cause:** Catch blocks in `src/app/api/reports/route.ts` and `src/app/api/reports/[slug]/route.ts` discarded errors, and the Postgres pool's TLS verification rejected the certificate chain in production (`SELF_SIGNED_CERT_IN_CHAIN`), compounded by serverless connection/pooler configuration differences (`db.<ref>.supabase.co:5432` vs. Transaction pooler `:6543` and any `sslmode=` query parameters).
- **Resolution:** Added structured `console.error` logging (`name`, `message`, `code`) while keeping generic client payloads intact, then added a call-time `DATABASE_SSL_VERIFY` opt-out in `src/lib/postgres.ts` (defaulting to `true`). Documented switching to the IPv4 Transaction pooler and passing Supabase's CA certificate via `ssl.ca` as the proper post-submission fix.

### Intake `504` Timeouts, `MAX_TOKENS` Truncation & Demand Spikes

- **Symptom:** `POST /api/intake` intermittently failed with `502` validation errors, `504` aborts (`This operation was aborted`), or upstream `UNAVAILABLE` high-demand errors.
- **Root cause:** Reasoning/thinking overhead and model latency exceeded request budgets or consumed output token headroom before structured JSON completed, alongside transient upstream load spikes.
- **Resolution:** Added `gemini-3.5-flash-lite` pricing/catalog support, kept the `11,000ms` timeout and Zod validation intact, and relied on deterministic manual workload editing/calculation fallbacks so users are never blocked from computing savings.

## 2. Lead Capture & Threshold Visibility

- **What went wrong:** Live verification showed the lead-capture form was not visible in the initial middle-band savings view, risking missed submissions.
- **Fix:** Moved `<PriceDropSignupShell />` to render unconditionally inside `WorkloadResults.tsx` while keeping `POST /api/leads` DB-first and Resend best-effort (`emailSent: false` on timeout/failure without rolling back saved leads).

## 3. What Worked Well

- Keeping `cost-engine.ts` deterministic and isolated from LLM extraction and persistence failures.
- Fail-closed abuse guards (rate limiting, payload caps, and non-leaking error responses).
- Time-boxing late debugging on deadline day to protect documentation and submission gates.

## 4. What We'd Do Differently Next Time

- Test real hosted Postgres + TLS/pooler connectivity from a preview deployment early instead of relying primarily on mocked DB tests.
- Configure Supabase's CA bundle (`ssl.ca`) and Transaction pooler URL in staging before launch day.
- Rotate any credentials exposed during screenshots/debugging immediately after the incident.
