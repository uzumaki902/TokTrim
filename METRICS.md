# Product Metrics

These are proposed definitions, not reported results. TokTrim has no verified analytics baseline or customer outcome data in this repository. Instrument only after choosing a privacy-preserving event design; never send raw workload descriptions, email addresses, company names, report contents, IPs, or headers to an analytics vendor.

## North star

**Weekly reviewed reports:** count distinct workload reports submitted for calculation each week after users have had the chance to review or edit the workload. This measures delivery of the product's core value better than page views or draft starts. Report counts are not proof that recommendations were implemented or savings realized.

## Funnel and activation

- **Landing-to-draft rate:** sessions that start plain-English intake or manual entry ÷ eligible landing sessions.
- **Draft-to-report completion:** sessions that submit a reviewed workload ÷ sessions that start a draft.
- **Manual fallback rate:** intake attempts that result in an error or manual-entry fallback ÷ intake attempts. Segment by safe error code, not prompt content.
- **Share rate:** reports with a share action ÷ completed reports. A click is not proof that another person opened the link.
- **Lead conversion:** successful lead submissions ÷ eligible report sessions shown the lead form. Keep this separate from report completion.

## Reliability and guardrails

Track intake success, timeout and validation-failure rates, p50/p95 response time, report calculation errors, and share-page 404/503 rates. Monitor daily reserved Gemini spend against the hard **$5 per UTC day** cap and alert on guardrail-store failures. Track lead delivery success separately from lead persistence: email failure is non-blocking and must not be reported as a lost lead.

## Quality and learning

In user research, measure whether people understand which inputs were inferred, whether estimates match their own bill range, and whether they evaluate a recommendation before adopting it. Treat provider invoice comparisons and realized savings as unverified until users voluntarily supply comparable, permissioned before-and-after data. Do not publish conversion, retention, market-size, or savings benchmarks until they are measured with a defined cohort, denominator, time window, and consent.
