# TokTrim Pricing Sources

Last checked: `2026-12-20`. Token prices are USD per **1,000,000 (1M) tokens**.
The catalog contains only models with public input and output token prices.
Each selectable model's `sizeTier` is paired with its optimizer `qualityTier`:
`flagship` → `frontier`, `mid` → `mid`, and `small` → `light`.

## OpenAI

Source: [API pricing](https://developers.openai.com/api/docs/pricing) — checked `2026-12-20`.

| Model ID | Model / tier | Input | Output | Cache hit | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: |
| `gpt-6.3-astra` | GPT-6.3 Astra — flagship / frontier | $8.00 | $40.00 | $0.40 | 0.5 |
| `gpt-6.2-sol` | GPT-6.2 Sol — mid / mid | $2.00 | $10.00 | $0.10 | 0.5 |
| `gpt-6-luna` | GPT-6 Luna — small / light | $0.10 | $0.50 | $0.01 | 0.5 |

The multiplier uses the published Batch API rate (50% of Standard). OpenAI's
separate background completion windows are 30% below Standard for 2 hours and
40% below Standard for 8 hours; those windows are not represented by this
single Batch API multiplier.

## Anthropic

Source: [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) — checked `2026-12-20`.

| Model ID | Model / tier | Input | Output | Cache hit | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: |
| `claude-opus-5.5` | Claude Opus 5.5 — flagship / frontier | $4.00 | $20.00 | $0.20 | 0.5 |
| `claude-sonnet-5.5` | Claude Sonnet 5.5 — mid / mid | $2.00 | $10.00 | $0.10 | 0.5 |
| `claude-haiku-5.5` | Claude Haiku 5.5 — small / light; base rates apply up to 100K prompt tokens | $0.10 | $0.50 | $0.01 | 0.5 |

Anthropic's Batch API rates are 50% of standard input and output rates.

## Google Gemini

Source: [Gemini API pricing](https://aistudio.google.com/docs/pricing) — checked `2026-12-20`.

| Model ID | Model / tier | Input | Output | Cache hit | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: |
| `gemini-4-carbon` | Gemini 4 Carbon — flagship / frontier | $4.00 | $20.00 | $0.20 | 0.5 |
| `gemini-4-neon` | Gemini 4 Neon — mid / mid | $3.00 | $15.00 | $0.15 | 0.5 |
| `gemini-4-hydrogen` | Gemini 4 Hydrogen — small / light | $1.50 | $7.50 | $0.075 | 0.5 |

The Gemini API lists Batch API processing at 50% below standard rates. Carbon's
cache-read rate is $0.20 per 1M tokens; it is not unavailable. Google Cloud's
regional/non-global rates and any endpoint premiums are not modeled here.

## Mistral

Sources: [Mistral inference pricing](https://docs.mistral.ai/inference/pricing) and
[Batch Processing](https://docs.mistral.ai/inference/batch-processing) — checked `2026-12-20`.
The current [model catalog](https://docs.mistral.ai/models) confirms the model names.

| Model ID | Model / tier | Input | Output | Cache hit | Batch multiplier |
| --- | --- | ---: | ---: | --- | --- |
| `mistral-large-4` | Mistral Large 4 — flagship / frontier | $0.70 | $2.10 | $0.07 | 0.5 |
| `mistral-small-4` | Mistral Small 4 — mid / mid | $0.15 | $0.60 | Not published | 0.5 |
| `ministral-3-3b` | Ministral 3 (3B) — small / light | $0.10 | $0.10 | Not published | 0.5 |

The pricing page lists Mistral Large 4's cache-hit rate. It does not publish a
cache-hit rate for Mistral Small 4 or Ministral 3 (3B). Mistral's Batch
Processing documentation states that batch inference is discounted by 50%.
Mistral's listed regional inference rates may include a 10% premium; TokTrim
does not model endpoint geography.

## DeepSeek

Source: [DeepSeek models and pricing](https://api-docs.deepseek.com/quick_start/pricing/) — checked `2026-12-20`.

| Model ID | Model / tier | Peak input | Peak output | Peak cache hit | Off-peak input | Off-peak output | Off-peak cache hit | Batch multiplier |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `deepseek-v4-pro` | DeepSeek V4 Pro — flagship / frontier | $1.32 | $3.96 | $0.044 | $0.66 | $1.98 | $0.022 | Not published |
| `deepseek-flash` | DeepSeek V4.1 Flash — mid / mid | $0.30 | $1.20 | $0.006 | $0.15 | $0.60 | $0.003 | Not published |

The public API catalog lists no separate small-tier model and no Batch API
discount multiplier. TokTrim's baseline cost calculation uses peak rates; the
optional off-peak values are retained as source metadata but are not applied by
the current cost engine.

**Unsupported small tier:** DeepSeek's current public model and pricing catalog
does not list a separate small model. No model or price is fabricated for this
slot; the workload form explains that the tier is unavailable.

## Groq — hosted open-weight models

Source: [Groq supported models and pricing](https://console.groq.com/docs/models) — checked `2026-12-20`.

| Model ID | Model / tier | Input | Output | Cache hit | Batch multiplier |
| --- | --- | ---: | ---: | --- | --- |
| `openai/gpt-oss-120b` | OpenAI GPT-OSS 120B hosted by Groq — flagship / frontier | $0.33 | $0.71 | Not published | Not published |
| `openai/gpt-oss-20b` | OpenAI GPT-OSS 20B hosted by Groq — mid / mid | $0.17 | $0.36 | Not published | Not published |

Groq's current model page publishes token rates for these two GPT-OSS entries.
It lists Llama 3.1 8B as **Contact Sales**, without public token rates, so that
model is excluded rather than assigned an invented price. The form explains
that Groq's small tier is unavailable.

## Catalog rules

- Every selectable model ID exists once in `src/lib/pricing.ts`; `src/lib/tiers.ts`
  derives its ID-to-quality-tier map from that catalog.
- A `null` cache or batch value means the cited source does not publish that
  price. A model entry with such a value includes a `pricingNotes` explanation.
- Unsupported provider/tier slots are listed in provider metadata and shown in
  the workload form; they are not represented as selectable, zero-priced models.
- All model and provider records use the check date `2026-12-20`.
