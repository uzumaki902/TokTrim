# Unit Economics

## What is and is not known

TokTrim currently estimates customer API spend; it does not earn the estimated savings, execute model changes, or reconcile estimates against provider invoices. The repository does not establish a subscription price, paid conversion rate, customer acquisition cost, retention, support cost, hosting cost, or gross margin. Revenue projections and LTV/CAC claims would therefore be invented. This document records the calculation inputs and the unknowns to measure before setting prices.

## Illustrative workload cost

The pricing catalog in `PRICING_SOURCES.md` was checked `2026-12-20`. Rates are USD per 1,000,000 tokens. For a simple workload of 40,000 requests per month, 1,500 input tokens and 400 output tokens per request:

- Input volume: 40,000 × 1,500 = 60,000,000 tokens.
- Output volume: 40,000 × 400 = 16,000,000 tokens.
- At OpenAI `gpt-6-luna` list rates ($0.10 input / $0.50 output per million), the unadjusted estimate is (60 × $0.10) + (16 × $0.50) = **$14/month**.
- At Google `gemini-4-carbon` list rates ($4.00 input / $20.00 output per million), it is (60 × $4.00) + (16 × $20.00) = **$560/month**.

This $546 difference is arithmetic, not a recommendation or a claim that the models are interchangeable. It excludes cache, batch, routing, long-context, regional, and other service-tier effects. Model suitability must be checked against the workload's quality requirement and representative evaluations. The example uses uncached standard input/output rates; it does not include Google's announced 1.25× Gemini 4 cache-write rate beginning `2027-01-12`. Recheck cached scenarios on or after that date, as directed in the source file. Provider rates can change.

## Savings are not TokTrim revenue

The cost engine estimates sequential effects from model selection, easy-request routing, caching, eligible batch processing, and then a flat 20% Meterline committed-capacity assumption. Each lever is measured against the preceding stage to avoid overlap. Meterline's assumed rate is not a verified contract or public offer; savings shown with it are scenario estimates, not guaranteed results. The product's `$1,000/month` savings CTA and `$50/month` “already efficient” threshold are product rules, not prices or market evidence.

## TokTrim operating costs

Plain-English intake uses Gemini and reserves estimated provider spend against a hard **$5 per UTC day** limit. That is a guardrail, not a monthly budget forecast or actual billing reconciliation. At the theoretical cap, reservations could total $150 across a 30-day month; actual usage may be lower, and reservations are not refunded after provider failures. Other variable costs include database, hosting, email delivery, and any future analytics or support; amounts are not established here.

Before introducing paid plans, measure cost per completed report, AI-intake cost per successful draft, email and infrastructure cost per active account, repeat use, and support burden. Then test willingness to pay and calculate gross margin from real invoices. Until those inputs exist, do not claim break-even volume, customer ROI, or unit profitability.
