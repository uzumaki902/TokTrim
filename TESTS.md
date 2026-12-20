# TokTrim Test & Verification Record

Last verified: `2026-12-20` (Asia/Kolkata).

## Automated test inventory

The latest `npm test` run passed **62 tests across all 8 automated test files**.
No automated intake test calls Gemini or another live service: route tests
mock `fetch` and the guardrail store factory, page tests stub browser `fetch`,
and the schema/store/engine tests are local.

| Test file | Tests | Coverage |
| --- | ---: | --- |
| `src/app/api/intake/route.test.ts` | 12 | Mocked `POST /api/intake`: request validation, missing key, malformed and schema-invalid model output, valid structured output, provider/network errors, timeout, rate limit, daily cap, ledger outage, and safe error responses. |
| `src/app/page.test.tsx` | 10 | Review-before-calculation, inferred-field badges, safe disabled/timeout/provider/guardrail fallback messages, invalid response handling, preservation of manual edits, and explicit manual submission after failure. |
| `src/lib/cost-engine.test.ts` | 11 | Nine deterministic engine cases cover baseline cost, qualifying downgrade, frontier quality, prompt caching, batch, routing, sequential committed-capacity discount, and no double-counting (including cache savings after downgrade). The last two tests exercise a **test-local** intake validator, not the production Zod parser. |
| `src/lib/intake-schema.test.ts` | 6 | Request validation and production `parseAndValidateIntakeOutput`: valid multi-line output, catalog model resolution, inferred-field preservation, malformed JSON, and invalid schema values. |
| `src/lib/intake-stores.test.ts` | 4 | In-memory per-key rate limiting, atomic daily reservations, test backend selection, and production fail-closed selection without Upstash. |
| `src/lib/pricing.test.ts` | 5 | Pricing/tier ID parity, provider slot handling, tier evidence, pricing metadata, and pricing-source documentation consistency. |
| `src/lib/workload-form.test.ts` | 12 | Workload defaults, sanitization, numeric validation/clamping, persistence and URL migration, inferred metadata round-trip, unavailable storage, and engine input conversion. |
| `src/lib/smoke.test.ts` | 2 | Node test environment, path aliases, and runtime dependencies. |

Run the complete suite with `npm test` (`vitest run`). To run an individual
file, use `npx vitest run <path-to-test-file>`.

### Cost-engine and no-double-counting coverage

`src/lib/cost-engine.test.ts` contains nine deterministic cost-engine cases,
including baseline pricing, downgrade eligibility, caching, batching,
intelligent routing, Meterline committed capacity, and quality-floor upgrades.
Test 7 checks that summed levers equal total savings and verifies the sequential
Meterline calculation; test 8 specifically ensures caching savings are
calculated for the replacement model after a downgrade, not double-counted on
the replaced model.

### Explicit LLM output schema checks

There are more than two mocked/local tests that validate generated output
against the production intake schema:

- `src/lib/intake-schema.test.ts`: accepts a valid two-line payload through
  `parseAndValidateIntakeOutput`, rejects malformed JSON, and rejects invalid
  shares, negative request counts, and empty line arrays.
- `src/app/api/intake/route.test.ts`: returns manual fallback for malformed
  model JSON and schema-invalid output, and accepts a valid output only after
  route-level parser validation.

The cost-engine file's test-local validator examples are separate and are not
counted as production schema tests.

## Run automated checks

```bash
npm test
npm run lint
npm run typecheck
git diff --check
```

`npm run typecheck` first runs `next typegen` through the package's
`pretypecheck` script, then `tsc --noEmit`.

The latest test run emitted two existing non-blocking Vite notices:
`vitest.config.ts` uses ESM syntax while loaded as CommonJS with
`configLoader: 'native'`, and `vite-tsconfig-paths` is detected although Vite
supports tsconfig path resolution natively. They did not fail tests.

## Real-browser workload-form checks

The app was started with `npm run dev` using Next.js `16.5.2` and exercised in
the integrated Playwright browser. These checks are manual browser checks, not
part of the Vitest suite. All final scenario checks passed:

- Added a third line and edited three independent lines with distinct provider,
  model, task type, quality requirement, request/token values, and prefix/batch
  shares.
- Reload restored all three lines and values. The saved localStorage envelope
  had schema version `1`, and the URL contained `?w=`.
- Malformed localStorage JSON plus invalid `?w=not-valid` fell back to the two
  sample workloads, cleared the invalid query value, and did not crash.
- Empty, zero, and negative request drafts, plus a blank token draft, blocked
  submission. Inline errors appeared and focus moved to the first invalid field;
  the savings summary remained unsubmitted.
- Fractional token input rounded to a whole number with a notice; a `125%`
  prefix share was limited to `100%` with a notice.
- Simulated localStorage write failure displayed the storage warning while
  keeping URL saving available. Simulated `history.replaceState` failure
  displayed the URL-sharing warning while keeping browser storage available.
- Reset restored the two sample lines, removed the stored workload, and cleared
  `?w=`.

No console errors or uncaught page errors were observed during the completed
browser scenarios. During test-script setup, one attempt stopped on an
automation-context `ReferenceError: URL is not defined`; a separate initial
History API simulation patched the prototype rather than the browser's own
`history.replaceState` method and did not trigger the warning. Both harness
issues were corrected, and the final runs above passed.

Screenshots are saved in the gitignored directory `.next/browser-verification/`:

- `step4-01-multiline.png`
- `step4-02-corrupt-fallback.png`
- `step4-03-invalid-submit.png`
- `step4-03-empty-request.png`
- `step4-04-reset.png`
- `step4-05-storage-warning.png`
- `step4-06-url-warning.png`

No production build or deployment verification was run as part of this check.
