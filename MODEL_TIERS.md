# TokTrim Model Quality Tiers

Last checked: `2026-12-20`.

TokTrim uses broad routing bands, not benchmark-score cutoffs:

- `flagship` maps to the optimizer's `frontier` tier.
- `mid` maps to `mid`.
- `small` maps to `light`.

The tier is an internal heuristic based on each provider's public model
positioning, capabilities, and (where provided) model size. It does **not** say
that models in the same band are equal, or that a model will pass a particular
workload's quality bar. The tiers are currently shared across all task types;
users should evaluate representative prompts and edge cases before switching
production traffic.

## Selectable model lineup and evidence

| Provider | Model ID | Catalog size / optimizer tier | Public evidence used for placement |
| --- | --- | --- | --- |
| OpenAI | `gpt-6.3-astra` | flagship / frontier | [OpenAI calls Astra its flagship for hardest projects](https://developers.openai.com/api/docs/models/gpt-6.3-astra). |
| OpenAI | `gpt-6.2-sol` | mid / mid | [OpenAI positions Sol for everyday work and as a price-performance balance](https://developers.openai.com/api/docs/models/gpt-6.2-sol). |
| OpenAI | `gpt-6-luna` | small / light | [OpenAI describes Luna as its most efficient model for focused, high-volume tasks](https://developers.openai.com/api/docs/models/gpt-6-luna). |
| Anthropic | `claude-fable-5-2` | flagship / frontier | [Anthropic positions Fable 5.2 for demanding reasoning and long-horizon agentic work](https://platform.claude.com/docs/en/models/fable-5-2/overview). |
| Anthropic | `claude-opus-5.5` | mid / mid | [Anthropic recommends Opus 5.5 for general workloads and Fable 5.2 for demanding reasoning](https://platform.claude.com/docs/en/models/overview); TokTrim keeps Opus in the middle band as a cost/quality alternative. |
| Anthropic | `claude-sonnet-5.5` | mid / mid | [Anthropic describes Sonnet 5.5 as a speed/intelligence balance](https://platform.claude.com/docs/en/models/overview). |
| Anthropic | `claude-haiku-5.5` | small / light | [Anthropic recommends Haiku 5.5 for high-volume, latency-sensitive work](https://platform.claude.com/docs/en/models/overview). |
| Google Gemini | `gemini-4-carbon` | flagship / frontier | [Google describes Carbon as its most capable reasoning model](https://aistudio.google.com/docs/models/gemini-4-carbon). |
| Google Gemini | `gemini-4-neon` | mid / mid | [Google positions Neon for complex engineering and analytical work, between Carbon and Helium](https://aistudio.google.com/docs/choosing-a-model). |
| Google Gemini | `gemini-4-hydrogen` | mid / mid | [Google describes Hydrogen for everyday coding and agentic workflows](https://aistudio.google.com/docs/models/gemini-4-hydrogen). |
| Google Gemini | `gemini-helium` | small / light | [Google positions Helium for speed, efficiency, and high-volume workloads](https://aistudio.google.com/docs/models/gemini-helium). |
| Google Gemini | `gemini-3.5-flash-lite` | small / light | [Google positions 3.5 Flash-Lite as its lowest-latency model for high-volume tasks](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite). |
| Mistral | `mistral-large-4` | flagship / frontier | [Mistral calls Large 4 its most capable model for agentic coding and cybersecurity](https://docs.mistral.ai/models/mistral-large-4-0). |
| Mistral | `mistral-small-4` | mid / mid | [Mistral describes Small 4 as an efficient hybrid model and documents its 119B parameters](https://docs.mistral.ai/models/mistral-small-4-0-26-03). |
| Mistral | `ministral-3-3b` | small / light | [Mistral documents Ministral 3 (3B) as a 3-billion-parameter edge model](https://docs.mistral.ai/models/ministral-3-3b-25-12). |
| DeepSeek | `deepseek-v4-pro` | flagship / frontier | [DeepSeek's public model/pricing table identifies V4 Pro and its higher per-token rates relative to Flash](https://api-docs.deepseek.com/quick_start/pricing/). |
| DeepSeek | `deepseek-flash` | mid / mid | [DeepSeek documents the Flash API ID, V4.1 Flash version, and lower public rates](https://api-docs.deepseek.com/quick_start/pricing/). |
| Groq hosted open-weight | `openai/gpt-oss-120b` | flagship / frontier | [Groq identifies GPT-OSS 120B as OpenAI's flagship open-weight model and publishes benchmark results](https://console.groq.com/docs/model/openai/gpt-oss-120b). |
| Groq hosted open-weight | `openai/gpt-oss-20b` | mid / mid | [Groq describes GPT-OSS 20B as the compact, cost-efficient variant and publishes benchmark results](https://console.groq.com/docs/model/openai/gpt-oss-20b). |

DeepSeek and Groq have no selectable small-tier model in this catalog. DeepSeek's
public API price list has no separate small model. Groq lists its Llama 3.1 8B
and Llama 3.3 70B production models as `Contact Sales`, without public token
prices, so TokTrim does not invent rates for them.

## Task types and recommendation limits

The same catalog tier applies to chat, classification/extraction, summarisation,
code generation, RAG/Q&A, and agentic/multi-step work. Task type changes
eligibility/routing assumptions, not a model's tier. For coding placements,
provider model documentation is the evidence above; [SWE-bench](https://www.swebench.com/)
is a public software-engineering benchmark, but TokTrim does not import its
scores or claim that the tier is a benchmark result. Workload-specific tests
remain necessary, especially for extraction accuracy, grounded answers, and
multi-step tool use.
