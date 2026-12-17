# TokTrim Pricing Sources

Last checked: `2026-12-17` (Asia/Kolkata). All token prices are in USD per **1,000,000 (1M) tokens** unless explicitly noted otherwise.

## OpenAI

- GPT-6.3 Astra (flagship): input $8.00 / output $40.00 per 1M tokens; cache read $0.40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- GPT-6.2 Sol (mid-tier): input $2.00 / output $10.00 per 1M tokens; cache read $0.10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- GPT-6.1 Terra (mid/small): input $1.00 / output $5.00 per 1M tokens; cache read $0.05 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- GPT-6 Luna (smallest): input $0.10 / output $0.50 per 1M tokens; cache read $0.01 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Batch pricing: eligible background requests are 30% below standard for 2-hour completion and 40% below standard for 8-hour completion — https://developers.openai.com/api/docs/pricing — checked 2026-12-17

## Anthropic

- Claude Opus 5.5 (flagship): input $4.00 / output $20.00 per 1M tokens; cache hit $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Claude Sonnet 5.5 (mid-tier): input $2.00 / output $10.00 per 1M tokens; cache hit $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Claude Haiku 5.5 (smallest, prompts up to 100K tokens): input $0.10 / output $0.50 per 1M tokens; cache hit $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- Batch pricing: 50% off standard input/output rates — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17

## Google (Gemini)

- Gemini 4 Carbon (flagship): input $4.00 / output $20.00 per 1M tokens — https://cloud.google.com/model-garden/pricing — checked 2026-12-17
- Gemini 4 Neon (mid-tier): input $3.00 / output $15.00 per 1M tokens; cache read $0.15 per 1M tokens — https://cloud.google.com/model-garden/pricing — checked 2026-12-17
- Gemini 4 Hydrogen (small/fast): input $1.50 / output $7.50 per 1M tokens; cache read $0.075 per 1M tokens — https://cloud.google.com/model-garden/pricing — checked 2026-12-17

## Mistral

- Mistral Medium 3.5 (mid-tier): input $1.50 / output $7.50 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- Mistral Large 4 (flagship/large): input $0.70 / output $2.10 per 1M tokens; cache hit $0.07 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- Mistral Small 4 (small): input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- Ministral 3 (3B) (smallest): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-17

## DeepSeek

- DeepSeek V4 Pro (flagship): peak input $1.32 / output $3.96 per 1M tokens, cache hit $0.044 per 1M tokens; off-peak input $0.66 / output $1.98 per 1M tokens, cache hit $0.022 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17
- DeepSeek V4.1 Flash (`deepseek-flash`, standard/mid): peak input $0.30 / output $1.20 per 1M tokens, cache hit $0.006 per 1M tokens; off-peak input $0.15 / output $0.60 per 1M tokens, cache hit $0.003 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-17

## Groq (Hosted Open-Weight Llama — Needs Manual Browser Verification)

- Llama 3.3 70B Versatile: input $0.59 / output $0.79 per 1M tokens (unverified cached reference — verify live on https://console.groq.com/docs/pricing before production sign-off)
- Llama 3.1 8B Instant: input $0.05 / output $0.08 per 1M tokens (unverified cached reference — verify live on https://console.groq.com/docs/pricing before production sign-off)
