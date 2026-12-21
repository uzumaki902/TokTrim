# TokTrim Pricing Sources

Last checked: `2026-12-20`. Prices are USD per 1,000,000 tokens unless stated
otherwise. These are public list prices, not negotiated enterprise rates.

The cost engine uses standard/short-context input and output prices. It does not
model endpoint, region, long-context, priority, or other service-tier premiums
unless explicitly listed below. `Cache write` is the price for a new repeated
prefix; `Cache read` is the price for a later cache hit. When a provider has no
separate write surcharge, the write price is the standard input price.

## OpenAI

Sources: [API pricing](https://developers.openai.com/api/docs/pricing) and
[prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching) —
checked `2026-12-20`. Cache-write rates below use the default 30-minute
retention.

| Model ID | Model / tier | Input | Output | Cache read | Cache write | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `gpt-6.3-astra` | GPT-6.3 Astra — flagship / frontier | $8.00 | $40.00 | $0.40 | $10.00 | 0.5 |
| `gpt-6.2-sol` | GPT-6.2 Sol — mid / mid | $2.00 | $10.00 | $0.10 | $2.50 | 0.5 |
| `gpt-6-luna` | GPT-6 Luna — small / light | $0.10 | $0.50 | $0.01 | $0.125 | 0.5 |

The 0.5 multiplier is the published Batch API rate. OpenAI also publishes
different rates for long context and other processing modes; those are not
modeled by the current workload input.

## Anthropic

Sources: [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing),
[model overview](https://platform.claude.com/docs/en/models/overview), and
[prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
— checked `2026-12-20`. Cache-write rates use the default 5-minute TTL.

| Model ID | Model / tier | Input | Output | Cache read | Cache write | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `claude-fable-5-2` | Claude Fable 5.2 — flagship / frontier | $8.00 | $40.00 | $0.20 | $10.00 | 0.5 |
| `claude-opus-5.5` | Claude Opus 5.5 — mid / mid | $4.00 | $20.00 | $0.20 | $5.00 | 0.5 |
| `claude-sonnet-5.5` | Claude Sonnet 5.5 — mid / mid | $2.00 | $10.00 | $0.10 | $2.50 | 0.5 |
| `claude-haiku-5.5` | Claude Haiku 5.5 — small / light, up to 100K prompt tokens | $0.10 | $0.50 | $0.01 | $0.125 | 0.5 |

Anthropic's Message Batches API is 50% off standard input and output rates.
Haiku's higher price for prompts over 100K tokens is not modeled.

## Google Gemini

Sources: [Gemini API pricing](https://aistudio.google.com/docs/pricing),
[context caching](https://aistudio.google.com/docs/caching), and
[model selection](https://aistudio.google.com/docs/choosing-a-model) — checked
`2026-12-20`.

| Model ID | Model / tier | Input | Output | Cache read | Cache write | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `gemini-4-carbon` | Gemini 4 Carbon — flagship / frontier | $4.00 | $20.00 | $0.20 | $4.00 | 0.5 |
| `gemini-4-neon` | Gemini 4 Neon — mid / mid | $3.00 | $15.00 | $0.15 | $3.00 | 0.5 |
| `gemini-4-hydrogen` | Gemini 4 Hydrogen — mid / mid | $1.50 | $7.50 | $0.075 | $1.50 | 0.5 |
| `gemini-helium` | Gemini Helium — small / light | $1.50 | $7.50 | $0.075 | $1.50 | 0.5 |
| `gemini-3.5-flash-lite` | Gemini 3.5 Flash-Lite — small / light | $0.30 | $2.50 | $0.03 | $0.30 | 0.5 |

As of the check date, Gemini implicit caching has no write surcharge; cache
writes are therefore priced at standard input. Google has announced a 1.25x
Gemini 4 cache-write rate beginning `2027-01-12`; the current rates above must
be reviewed on or after that date, including whether the change applies to
Helium. Gemini Batch API processing is 50% below standard rates. Cached-token
pricing for the current model and batch tiers is included in the multiplier.
For Gemini 3.5 Flash-Lite, published output pricing includes thinking
(reasoning) tokens, and free-tier API prompts and responses may be used by
Google to improve its products.

## Mistral

Sources: [Mistral inference pricing](https://docs.mistral.ai/inference/pricing),
[prompt caching](https://docs.mistral.ai/inference/conversations/advanced/prompt-caching),
[Batch Processing](https://docs.mistral.ai/inference/batch-processing), and the
[model catalog](https://docs.mistral.ai/models) — checked `2026-12-20`.

| Model ID | Model / tier | Input | Output | Cache read | Cache write | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `mistral-large-4` | Mistral Large 4 — flagship / frontier | $0.70 | $2.10 | $0.07 | $0.70 | 0.5 |
| `mistral-small-4` | Mistral Small 4 — mid / mid | $0.15 | $0.60 | $0.015 | $0.15 | 0.5 |
| `ministral-3-3b` | Ministral 3 (3B) — small / light | $0.10 | $0.10 | $0.01 | $0.10 | 0.5 |

Mistral's price table gives no model-specific cache price for Small 4 or
Ministral 3 (3B); its caching documentation sets cached input at 10% of standard
input unless a model-specific price is listed. No separate cache-write premium
is listed, so writes use standard input price. Mistral Batch Processing
documents a 50% discount. Regional inference rates can add 10%; regional
premiums are not modeled.

## DeepSeek

Source: [DeepSeek models and pricing](https://api-docs.deepseek.com/quick_start/pricing/)
— checked `2026-12-20`.

| Model ID | Model / tier | Peak input | Peak output | Cache read | Cache write | Off-peak input | Off-peak output | Off-peak cache read | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `deepseek-v4-pro` | DeepSeek V4 Pro — flagship / frontier | $1.32 | $3.96 | $0.044 | $1.32 | $0.66 | $1.98 | $0.022 | Not published |
| `deepseek-flash` | DeepSeek V4.1 Flash — mid / mid | $0.30 | $1.20 | $0.006 | $0.30 | $0.15 | $0.60 | $0.003 | Not published |

DeepSeek bills cache misses at its standard input rate, has no published Batch
API multiplier, and its off-peak rates are half its peak rates. TokTrim uses
peak rates for baseline calculations; off-peak values are documented source
metadata but are not applied by the cost engine.

**Unsupported small tier:** DeepSeek's public API catalog has no separate
small-tier model, so no model or price is fabricated for that slot.

## Groq — hosted open-weight models

Sources: [Groq supported models and pricing](https://console.groq.com/docs/models),
[GPT-OSS 120B](https://console.groq.com/docs/model/openai/gpt-oss-120b), and
[GPT-OSS 20B](https://console.groq.com/docs/model/openai/gpt-oss-20b) — checked
`2026-12-20`.

| Model ID | Model / tier | Input | Output | Cache read | Cache write | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `openai/gpt-oss-120b` | OpenAI GPT-OSS 120B hosted by Groq — flagship / frontier | $0.33 | $0.71 | $0.17 | $0.33 | Not published |
| `openai/gpt-oss-20b` | OpenAI GPT-OSS 20B hosted by Groq — mid / mid | $0.17 | $0.36 | $0.09 | $0.17 | Not published |

Groq publishes cached-input prices but no separate cache-write surcharge or
Batch API multiplier for these models. Llama 3.1 8B and Llama 3.3 70B are listed
as `Contact Sales`, without public token prices, so they are excluded.

## Cost-engine assumptions and catalog rules

- The engine assumes one cache write followed by nine cache reads for every ten
  uses of a repeated prefix. This is an explicit estimate because the workload
  form does not ask for cache lifetime, write frequency, or observed hit rate.
- After selecting a target, the engine prices the assumed routing split at
  list rates. Cache economics then apply separately to the target and routed
  model branches; batch pricing applies only where a public multiplier is
  listed, and only to each branch's eligible share.
- Batch pricing is applied to post-cache spend for its eligible share; the
  estimate assumes the provider's published multiplier also applies to the
  applicable cached-token price.
- Routing assumes these easy-request shares: chat 30%, classification/extraction
  35%, summarisation 25%, RAG/Q&A 30%, code generation 15%, and agentic/multi-step
  0%. These are planning estimates, not measured traffic shares: simple FAQs
  or lookups can often use a low-cost model, while multi-step tool loops can
  compound small-model errors. An optional per-line override replaces the
  default. The routed share is priced on the light model after its own cache
  and batch estimates; the remainder stays on the selected target. Routing is
  disabled when the requirement is `must stay frontier`. For other requirements
  the light-model easy-share is an explicit quality trade-off, not a guarantee;
  validate that subset with workload-specific evaluations.
- Lever order is: baseline current list price; select the cheapest model meeting
  the quality requirement; split the assumed easy share to a light model at
  list rates; apply each branch's cache write/read economics; apply each
  branch's eligible batch discount to post-cache cost; then apply Meterline's
  assumed flat 20% committed-capacity discount to the spend remaining. Each
  lever is measured against the preceding stage so the savings do not overlap.
  If the current model fails the quality requirement, the model-change lever
  can be negative (an increase) rather than hiding the cost of meeting that
  requirement.
- The Meterline 20% rate is the flat discount assumption specified for the
  assignment, not a verified Meterline contract or public offer. The `$1,000`
  monthly-savings CTA threshold and `$50` "already efficient" threshold are
  TokTrim product rules, not provider prices.
- Every selectable model ID appears once in `src/lib/pricing.ts`; `src/lib/tiers.ts`
  derives its model-to-quality-tier map from that catalog.
- `null` cache or batch rates mean no public rate could be verified. Such rates
  are not treated as free discounts.
- Unsupported provider/tier slots are documented in provider metadata and the
  workload selector; they are not represented as selectable, zero-priced models.
