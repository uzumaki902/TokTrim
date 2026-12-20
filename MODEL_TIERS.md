# TokTrim Model Quality Tiers

Last checked: `2026-12-20`.

TokTrim uses one catalog-level tier for each selectable model. `src/lib/pricing.ts`
is the source of truth: `flagship` maps to `frontier`, `mid` maps to `mid`, and
`small` maps to `light`. `src/lib/tiers.ts` derives its model-ID lookup directly
from this catalog, so a model cannot be assigned a different optimizer tier in
a second list.

These are broad routing bands, not benchmark scores or guarantees of quality.
The current tier mapping is the same across all task types. Actual suitability
depends on the prompts, data, evaluation criteria, and failure cost of a
workload; test candidate models on representative examples before switching.

## Selectable model lineup

| Provider | Model ID | Catalog size | Optimizer quality tier |
| --- | --- | --- | --- |
| OpenAI | `gpt-6.3-astra` | flagship | frontier |
| OpenAI | `gpt-6.2-sol` | mid | mid |
| OpenAI | `gpt-6-luna` | small | light |
| Anthropic | `claude-opus-5.5` | flagship | frontier |
| Anthropic | `claude-sonnet-5.5` | mid | mid |
| Anthropic | `claude-haiku-5.5` | small | light |
| Google Gemini | `gemini-4-carbon` | flagship | frontier |
| Google Gemini | `gemini-4-neon` | mid | mid |
| Google Gemini | `gemini-4-hydrogen` | small | light |
| Mistral | `mistral-large-4` | flagship | frontier |
| Mistral | `mistral-small-4` | mid | mid |
| Mistral | `ministral-3-3b` | small | light |
| DeepSeek | `deepseek-v4-pro` | flagship | frontier |
| DeepSeek | `deepseek-flash` | mid | mid |
| Groq hosted open-weight | `openai/gpt-oss-120b` | flagship | frontier |
| Groq hosted open-weight | `openai/gpt-oss-20b` | mid | mid |

DeepSeek and Groq do not currently have a selectable small-tier model with
publicly verifiable token prices. Their workload-form entries explain why that
slot is unavailable rather than inventing a model or price.

## Task types and recommendation limits

The six task types share the catalog tiers: chat, classification/extraction,
summarisation, code generation, RAG/Q&A, and agentic/multi-step. The optimizer
uses the selected task type and quality requirement to filter models, but the
task type does not currently change a model's tier. These tiers should not be
read as evidence that two models have equal benchmark performance for a
particular task.
