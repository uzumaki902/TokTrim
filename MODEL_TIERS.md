# TokTrim Per-Task Quality Tiers & Benchmarks

Last updated: `2026-12-17` (Asia/Kolkata).

Each model in `src/lib/pricing.ts` is assigned a quality tier per task type:

- **`frontier`**: High capability suited to demanding or multi-step/complex execution on that task.
- **`mid`**: Strong general/production quality suited to standard workloads where "good enough is fine".
- **`light`**: Compact/fast/low-cost tier suited to structured, high-volume, or "cheapest that works" tasks.

## Public Benchmark & Reference Sources

- **LMArena / Chatbot Arena Leaderboards** (chat, coding, agentic, work/multimodal preferences): https://huggingface.co/spaces/lmarena-ai/arena-leaderboard and https://www.lmsys.org/blog/2024-03-01-policy/
- **SWE-bench & SWE-bench-Live Leaderboards** (real-world software engineering & multi-step code resolution): https://www.swebench.com/ and https://swe-bench-live.github.io/
- **LiveCodeBench Leaderboard** (contamination-free coding & algorithmic evaluation): https://livecodebench.github.io/leaderboard.html
- **Provider Documentation** (model positioning, context/latency trade-offs, and pricing):
  - OpenAI: https://developers.openai.com/api/docs/pricing
  - Anthropic: https://platform.claude.com/docs/en/about-claude/pricing
  - Google (Gemini): https://cloud.google.com/model-garden/pricing
  - Mistral: https://docs.mistral.ai/inference/pricing
  - DeepSeek: https://api-docs.deepseek.com/quick_start/pricing/
  - Groq: https://console.groq.com/docs/pricing

## Task Tier Matrix

### 1. `chat`

- **Frontier:** `gpt-6.3-astra`, `claude-opus-5.5`, `gemini-4-carbon` — backed by general preference/arena rankings (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard) and provider flagship specs.
- **Mid:** `gpt-6.2-sol`, `claude-sonnet-5.5`, `gemini-4-neon`, `mistral-medium-3.5`, `mistral-large-4`, `deepseek-v4-pro`, `deepseek-v4.1-flash`, `llama-3.3-70b-groq` — backed by arena/general capability tiers (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard).
- **Light:** `gpt-6-luna`, `claude-haiku-5.5`, `gemini-4-hydrogen`, `mistral-small-4`, `ministral-3-3b`, `llama-3.1-8b-groq` — backed by lightweight/low-latency tier positioning (https://developers.openai.com/api/docs/pricing, https://platform.claude.com/docs/en/about-claude/pricing, https://docs.mistral.ai/inference/pricing).

### 2. `classification/extraction`

- **Frontier:** `gpt-6.3-astra`, `claude-opus-5.5`, `gemini-4-carbon` — backed by structured/knowledge-work capability rankings (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard).
- **Mid:** `gpt-6.2-sol`, `claude-sonnet-5.5`, `gemini-4-neon`, `mistral-medium-3.5`, `mistral-large-4`, `deepseek-v4-pro`, `deepseek-v4.1-flash`, `llama-3.3-70b-groq` — backed by general instruction/extraction benchmarks (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard).
- **Light:** `gpt-6-luna`, `claude-haiku-5.5`, `gemini-4-hydrogen`, `mistral-small-4`, `ministral-3-3b`, `llama-3.1-8b-groq` — often sufficient for narrow schemas, tags, and label extraction when validated by schema checks (https://docs.mistral.ai/inference/pricing, https://platform.claude.com/docs/en/about-claude/pricing).

### 3. `summarisation`

- **Frontier:** `gpt-6.3-astra`, `claude-opus-5.5`, `gemini-4-carbon` — backed by general preference/work rankings (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard).
- **Mid:** `gpt-6.2-sol`, `claude-sonnet-5.5`, `gemini-4-neon`, `mistral-medium-3.5`, `mistral-large-4`, `deepseek-v4-pro`, `deepseek-v4.1-flash`, `llama-3.3-70b-groq` — backed by general text generation & synthesis tiers (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard).
- **Light:** `gpt-6-luna`, `claude-haiku-5.5`, `gemini-4-hydrogen`, `mistral-small-4`, `ministral-3-3b`, `llama-3.1-8b-groq` — backed by fast/compact model docs (https://developers.openai.com/api/docs/pricing, https://platform.claude.com/docs/en/about-claude/pricing).

### 4. `code generation`

- **Frontier:** `gpt-6.3-astra`, `claude-opus-5.5`, `deepseek-v4-pro`, `gemini-4-carbon` — backed by coding/software-engineering leaderboards (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard, https://www.swebench.com/, https://livecodebench.github.io/leaderboard.html).
- **Mid:** `gpt-6.2-sol`, `claude-sonnet-5.5`, `deepseek-v4.1-flash`, `gemini-4-neon`, `mistral-large-4`, `mistral-medium-3.5`, `llama-3.3-70b-groq` — backed by SWE/code benchmarks and general coding capability (https://www.swebench.com/, https://swe-bench-live.github.io/, https://livecodebench.github.io/leaderboard.html).
- **Light:** `gpt-6-luna`, `claude-haiku-5.5`, `gemini-4-hydrogen`, `mistral-small-4`, `ministral-3-3b`, `llama-3.1-8b-groq` — suitable only for boilerplate, simple snippets, or "cheapest that works" tasks with test verification (https://livecodebench.github.io/leaderboard.html).

### 5. `RAG/Q&A`

- **Frontier:** `gpt-6.3-astra`, `claude-opus-5.5`, `gemini-4-carbon` — backed by high-reasoning and grounded synthesis rankings (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard).
- **Mid:** `gpt-6.2-sol`, `claude-sonnet-5.5`, `gemini-4-neon`, `mistral-large-4`, `mistral-medium-3.5`, `deepseek-v4-pro`, `deepseek-v4.1-flash`, `llama-3.3-70b-groq` — backed by general Q&A/instruction benchmarks (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard).
- **Light:** `gpt-6-luna`, `claude-haiku-5.5`, `gemini-4-hydrogen`, `mistral-small-4`, `ministral-3-3b`, `llama-3.1-8b-groq` — suitable for straightforward lookup Q&A over tight retrieved context (https://platform.claude.com/docs/en/about-claude/pricing, https://docs.mistral.ai/inference/pricing).

### 6. `agentic/multi-step`

- **Frontier:** `gpt-6.3-astra`, `claude-opus-5.5`, `deepseek-v4-pro`, `gemini-4-carbon` — backed by agent and software issue resolution leaderboards (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard, https://www.swebench.com/, https://swe-bench-live.github.io/).
- **Mid:** `gpt-6.2-sol`, `claude-sonnet-5.5`, `deepseek-v4.1-flash`, `gemini-4-neon`, `mistral-large-4`, `mistral-medium-3.5`, `llama-3.3-70b-groq` — backed by agent/coding benchmark tiers (https://www.swebench.com/, https://swe-bench-live.github.io/).
- **Light:** `gpt-6-luna`, `claude-haiku-5.5`, `gemini-4-hydrogen`, `mistral-small-4`, `ministral-3-3b`, `llama-3.1-8b-groq` — reserved for bounded/single-hop tool steps or "cheapest that works" workflows with strict guardrails (https://huggingface.co/spaces/lmarena-ai/arena-leaderboard).

## Where Engineering Judgment Was Needed

1. **Cross-family & cross-benchmark normalization:** Public leaderboards measure different harnesses, prompt formats, and evaluation dates (such as LMArena Arena rankings vs. SWE-bench / LiveCodeBench). Mapping leaderboard scores to a three-level `frontier` / `mid` / `light` scale per task is an engineering abstraction, not a raw score.
2. **Domain eval readiness:** Practitioners with custom prompts, fine-tuning, or strict domain criteria (such as specialized extraction, multimodal/3D/voice pipelines, or high-stakes tool use) still need their own eval suite before adopting a cheaper model—so `MODEL_TIERS.md` provides a starting tier baseline rather than a guarantee of pass rates.
3. **Unverified open-weight / third-party entries:** Models whose live provider pricing or benchmark coverage is partial (e.g., Groq-hosted Llama entries marked `needsManualCheck` in `src/lib/pricing.ts`) are conservatively tiered and flagged for verification.
