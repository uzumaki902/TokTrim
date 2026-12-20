# TokTrim Test & Verification Record

Last verified: `2026-12-20` (Asia/Kolkata).

## Automated tests

The latest `npm test` run passed **35 tests across 5 files**:

| Test file | Tests | Coverage |
| --- | ---: | --- |
| `src/lib/cost-engine.test.ts` | 11 | Cost calculation, model qualification, caching, batching, routing, non-overlapping savings, committed-capacity discount, quality-floor upgrades, and test-local intake validation examples. |
| `src/lib/workload-form.test.ts` | 11 | Workload normalization, validation/clamping helpers, versioned and legacy URL/storage payloads, corrupt/future payload rejection, storage access, and engine conversion. |
| `src/lib/intake-schema.test.ts` | 6 | Intake request validation, parsed output validation, catalog model resolution, inferred-field handling, and malformed/out-of-range rejection. |
| `src/lib/pricing.test.ts` | 5 | Catalog/tier ID parity, provider tier coverage, cited tier evidence, pricing metadata, and pricing-source documentation consistency. |
| `src/lib/smoke.test.ts` | 2 | Node test environment, path aliases, and runtime dependencies. |

`cost-engine.test.ts` has a small validator defined inside the test file; the
production intake schema is tested separately in `intake-schema.test.ts`.

The same verification sequence also passed:

- `npm run lint` — ESLint exited successfully.
- `npm run typecheck` — Next.js route type generation and `tsc --noEmit` succeeded.
- `git diff --check` — passed.

Vitest emitted two non-blocking configuration notices: `vitest.config.ts` uses
ESM syntax while being loaded as CommonJS with `configLoader: 'native'`, and
`vite-tsconfig-paths` is detected even though Vite has native tsconfig-path
support. These were warnings, not test failures.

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

## Run automated tests

```bash
npm test
npm run lint
npm run typecheck
git diff --check
```
