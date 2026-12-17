# TokTrim Automated Test Suite

Last updated: `2026-12-17` (Asia/Kolkata).

## Test Files & Coverage

### `src/lib/cost-engine.test.ts` (9 tests)

Covers deterministic cost-engine math, quality-tier filtering, pricing levers, non-overlapping lever order, and plain-English intake schema validation:

1. **Baseline current monthly spend:** Verifies standard monthly cost calculation from per-1M input/output token rates.
2. **Model downgrade (`cheapest that works`):** Verifies downgrading from a frontier model reduces monthly spend while respecting task tier eligibility.
3. **Quality lock (`must stay frontier`):** Verifies no cheaper model is chosen over the lowest-cost qualifying frontier model when `downgrade === 0`.
4. **Prompt caching savings:** Verifies caching savings are computed from the repeated input prefix share and the recommended model's cached input rate.
5. **Batch pricing savings:** Verifies batch discounts apply to the batch-eligible share of traffic.
6. **Routing savings & guardrails:** Verifies easy-request routing applies to eligible tasks (like `chat`) and is disabled (`$0`) for `agentic/multi-step` workloads.
7. **Non-overlapping levers & Meterline 20% discount:** Verifies that total lever savings never exceed baseline spend, routing does not double-count when already downgraded to a `light` model, and Meterline's flat 20% committed-capacity discount applies last to the remaining spend.
8. **Valid intake schema validation:** Verifies well-formed structured workload lines pass schema validation.
9. **Invalid LLM output rejection & manual fallback:** Verifies malformed or unknown-model intake payloads are rejected cleanly so the app can fall back to the manual form.

### `src/lib/smoke.test.ts` (2 tests)

Smoke checks verifying core project exports and baseline sanity alongside the cost-engine suite.

## How to Run the Tests

Run the full automated test suite via Vitest:

```bash
npm test
```
