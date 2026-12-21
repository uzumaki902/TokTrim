# TokTrim Build Log

## Day 1 — 2026-12-16

**Hours worked:** 4
**Shipped today:** Initialized the TokTrim repository (`uzumaki902/TokTrim`), reviewed the full product specification and architecture constraints, gathered official pricing and benchmark documentation across six core LLM providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq/Together), and conducted customer discovery conversations with AI engineers and founders (Abhi Jain, Trilochanprasad B Hilli, Manav Kulshrestha, and Mohammad Niyaz Hashmi) plus documented initial notes in `CUSTOMER_CONVERSATIONS.md`.
**Learned:** High-spend builders ($1k–$20k/mo) already know about prompt caching and cheaper models, so generic "use a smaller model" advice falls flat unless backed by task-specific quality-tier reasoning (eval readiness), transparent token tracking, and honest "already efficient" feedback when savings are minimal. Meanwhile, crossing ~$1,000/month on thin margins is a real inflection point where teams seek committed discounts or self-hosting.
**Stuck on:** Balancing seat-based enterprise AI users (such as Mohammad's team using enterprise Claude Code and GitHub Copilot) with metered API spenders; scheduled a Friday 8:00 PM IST team call with Mohammad to dig into metered pipeline usage and collaboration insights.
**Tomorrow:** Implement `src/lib/pricing.ts` and `src/lib/tiers.ts` backed by verified official pricing pages (`PRICING_SOURCES.md`) and benchmark links (`MODEL_TIERS.md`), build the deterministic `src/lib/cost-engine.ts` without double-counting interacting levers, and write unit tests covering the cost engine.

## Day 2 — 2026-12-17

**Hours worked:** 3
**Shipped today:** Authored `PRICING_SOURCES.md` and `src/lib/pricing.ts` across six providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq/Llama) with source URLs and check dates, defined per-task quality tiers in `MODEL_TIERS.md` and `src/lib/tiers.ts` across all six task types and three quality requirements, implemented the deterministic cost engine in `src/lib/cost-engine.ts` with sequential non-overlapping levers and Meterline's 20% committed-capacity discount, and added automated tests in `src/lib/cost-engine.test.ts` and `src/lib/smoke.test.ts` passing `npm test`, `npm run lint`, and `npm run typecheck`.
**Learned:** Live provider lineups, peak/off-peak rates, and batch rules differ from initial guesses, and ordering levers sequentially on remaining spend prevents double-counting. Also learned that when a cheaper model already wins in the downgrade step (such as `deepseek-v4-pro` on `must stay frontier` workloads), downstream caching or batch assertions in unit tests must account for the selected target model rather than assuming the original input model stays untouched.
**Stuck on:** Running tests initially hit `ERR_MODULE_NOT_FOUND` under Node's `--experimental-strip-types` due to extensionless relative TypeScript imports, and Vitest reported no test suite before switching from `node:test` to `vitest` (`import { test } from "vitest"`). Once switched to Vitest, three unit tests initially failed because the downgrade lever chose a cheaper qualifying model before caching/batch math ran, and Vitest also emitted a non-blocking `configLoader: 'native'` warning on `vitest.config.ts` (plus Groq's pricing still needs manual browser verification).
**Tomorrow:** Build the workload input form with reload persistence, plain-English LLM intake parser with schema validation and manual fallback (`PROMPTS.md`), and the results page with per-line breakdowns, top-three model comparisons, lever contribution chart, and honest "already efficient" / Meterline CTA states.

## Day 3 — 2026-12-18

**Hours worked:** 5
**Shipped today:** Built the client-safe workload state/codec layer (`src/lib/workload-form.ts`), unit tests (`src/lib/workload-form.test.ts` — 8 tests passing, 19 total across 3 test files), the `?w=` + `localStorage` persistence hook (`src/hooks/useWorkloadPersistence.ts`), and the multi-line `WorkloadForm` component (`src/components/WorkloadForm.tsx`) supporting all 6 providers, 6 task types, 3 quality tiers, prefix/batch shares, duplicate/remove controls, and manual-check badges; verified `eslint`, `tsc --noEmit`, and `vitest run` exit 0.
**Learned:** Separating numeric draft strings from sanitized engine state avoids cursor/input glitches while keeping `localStorage` and `?w=` URL persistence deterministic, and guarding `src/components/WorkloadForm.tsx` with an imperative `applyParsedLines` ref gives the upcoming LLM intake flow a clean review-before-math handoff.
**Stuck on:** Live browser reload/corruption checks (`/?w=not-valid` + malformed `toktrim_workload_v1`), the server-side plain-English intake route (`PROMPTS.md`), and the results dashboard (MVP 4) rolled over past midnight and did not finish before Day 3 closed.
**Tomorrow:** Wire and verify `WorkloadForm` in the browser (reload + corruption tests), ship the server-side plain-English intake route with schema validation, inferred-field markers, manual fallback, rate/spend caps, and `PROMPTS.md`, and build the MVP 4 results dashboard.

````[cite: 3]

```bash
git add BUILD_LOG.md
git commit -m "docs: add day 3 build log entry"
```[cite: 3]
````

## Day 4 — 2026-12-19

**Hours worked:** 1
**Shipped today:** Drafted the intake contract and runtime validation schema in `src/lib/intake-schema.ts` (enforcing request length/type checks, 1–8 line structured output bounds, `inferredFields` markers, and catalog model/line sanitization separate from `cost-engine.ts`).
**Learned:** Keeping LLM intake parsing and schema validation strictly isolated from `cost-engine.ts` makes it easier to reject malformed or out-of-range model output before any deterministic cost math runs.
**Stuck on:** Ran out of time before midnight, so unit tests for `intake-schema.ts`, the persistent rate-limit/`$5/day` spend-ledger wiring, `PROMPTS.md`, browser reload/corruption checks on `WorkloadForm`, and the results dashboard all rolled over.
**Tomorrow:** Add `src/lib/intake-schema.test.ts`, wire persistent rate limiting and the `$5/day` LLM spend cap into `/api/intake` and lead capture, finish the results dashboard and remaining docs/CI/deployment, and submit before the 11:59 PM IST deadline.

## Verification update — 2026-12-20

**Git history checked:** The current `HEAD` is `471af1a` (`feat(workload-form): version persistence envelopes and warn on storage limits`), following `a908a38` (numeric draft validation and notices) and `23bdefb` (pricing catalog/tier alignment). These implementation commits were already present; this verification update did not change application code.

**Browser verification:** Started the local Next.js 16.5.2 development server and exercised the real workload form with the integrated Playwright browser. Passed multi-line add/edit and distinct values across Google, DeepSeek, and Mistral; reload restoration from version-1 localStorage and `?w=`; malformed storage plus invalid-URL fallback to the two sample lines; empty, zero, and negative request plus blank-token submission blocking and focus; numeric rounding and percentage-clamping notices; simulated localStorage and History API failures with their non-blocking warnings; and Reset clearing stored data and `?w=`. No console or uncaught page errors were observed in the completed scenarios. Screenshots are in the gitignored `.next/browser-verification/` folder; detailed outcomes are recorded in `TESTS.md`.

**Automated checks:** `npm test` passed 32 tests across 5 files; `npm run lint`, `npm run typecheck` (including Next.js type generation), and `git diff --check` all exited successfully. Vitest still prints non-blocking configuration notices about ESM syntax in `vitest.config.ts` under the CommonJS/native loader and the detected `vite-tsconfig-paths` plugin.

**Verification caveats:** One initial browser automation attempt stopped because the tool's outer context did not define `URL`; a later History API simulation patched the prototype instead of the browser's own method. These were test-harness issues, not application errors. The corrected browser checks passed. No production build or deployment check was run.

**Intake timeout observation:** A live request using the default Gemini model
`gemini-helium` was reported to return HTTP `504` with code `AI_TIMEOUT`. The
route's configured abort timeout is 15,000 ms; the cause of the timeout was
not determined. No API key, prompt text, or other secret was recorded.

## Day 5 — 2026-12-20

**Hours worked:** 7
**Shipped today:** Finished MVP 2 intake hardening and documentation (client-owned fallback copy, state preservation on errors, `PROMPTS.md`, and `TESTS.md` indexing 62 mocked tests across 8 files), completed MVP 4 results UI across Steps 1–4 (headline KPIs, >$1,000/month Meterline callout, honest low-savings/higher-cost states with disabled price-alert controls, per-line breakdowns, top-3 model option comparisons with list-price caveats, and `SavingsLeverChart.tsx` with Meterline's 20% discount separated), and incorporated adjustments/audit checks around MVP 1 and MVP 3. Verified 70 passing tests across 10 files, lint, typecheck, production build, `git diff --check`, and a local 390px mobile viewport check.
**Learned:** Keeping Meterline's assumed 20% discount out of the sequential lever chart avoids visual double-counting, client-owned fallback messaging prevents leaking raw server errors, and forcing read-only audits separates "code exists" from "verified against the brief."
**Stuck on:** DeepSeek and Groq small tiers remain explicitly unsupported in the catalog; pricing/tier URLs are traceable in-repo rather than live-verified; Vitest still logs two non-blocking Vite config notices; LF/CRLF hygiene needs a quick diff check; and MVP 5, MVP 6, live deployment, CI on `main`, and remaining root docs are still pending.
**Tomorrow:** Ship MVP 6 (shareable public URL without PII + dynamic OG image) and MVP 5 (lead capture backend, transactional email, and lead-form abuse protection), deploy and verify the live URL, confirm green CI on `main` and mobile Lighthouse targets, and complete the remaining root Markdown files before the 11:59 PM IST cutoff[cite: 1, 2].

### Day 6 — 2026-12-21 (Submission Day: Intake, Persistence, Lead Capture & Final Hardening)

- **Intake & Pricing:** Added `gemini-3.5-flash-lite` to `src/lib/pricing.ts` with published Google AI Studio rates ($0.30/1M input, $2.50/1M output incl. thinking tokens, $0.03/1M cached read; cached-write and batch conventions aligned with `PRICING_SOURCES.md`), updated `MODEL_TIERS.md`, `PRICING_SOURCES.md`, and `PROMPTS.md`, and kept the `11,000ms` timeout and manual fallback in `/api/intake/route.ts`. Full suite remained green (115 tests across 20 files, `tsc --noEmit`, and `eslint` clean).
- **Diagnostics on Report Routes:** Added structured `console.error` logging (`name`, `message`, `code`) to the `503` catch blocks in `src/app/api/reports/route.ts` (`REPORT_STORE_UNAVAILABLE`) and `src/app/api/reports/[slug]/route.ts` (`REPORT_LOOKUP_UNAVAILABLE`) without altering client responses or leaking internals (4/4 tests passing).
- **Postgres TLS Toggle:** Updated `src/lib/postgres.ts` so `getPostgresPool()` reads `DATABASE_SSL_VERIFY` at call time (`!== "false"`, preserving the `rejectUnauthorized: true` default and `isSupabase` host gate). Targeted tests passed (9/9 across `leads-db.test.ts`, `public-reports-db.test.ts`, and `reports/route.test.ts`, plus `lint` and `tsc`).
- **Lead Capture & Best-Effort Email:** Rendered `<PriceDropSignupShell />` unconditionally in `WorkloadResults.tsx` regardless of savings thresholds, kept DB-first persistence in `POST /api/leads`, and isolated Resend timeouts/errors inside `try/catch` / `AbortController` warnings returning `201` with `emailSent: false` (25/25 targeted tests passing).
- **Open Production Caveats at Cutoff:** Live `POST /api/reports` still surfaced `503` (`REPORT_STORE_UNAVAILABLE`) with `SELF_SIGNED_CERT_IN_CHAIN` on Vercel (`dpl_4cBGUNCtBkrU88RSnPZLN8zS4ZVU`, request `qdbzn-1797874601369-3c971807bda4`), and `/api/intake` experienced upstream `504` timeouts / `UNAVAILABLE` demand spikes. Flagged for post-submission pooler/CA-cert remediation and credential rotation.
