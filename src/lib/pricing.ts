export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export type ModelSizeTier = "flagship" | "mid" | "small";

export interface ModelPricing {
  id: string;
  provider: ProviderId;
  providerName: string;
  name: string;
  sizeTier: ModelSizeTier;
  /** USD per 1,000,000 standard input tokens (peak rate when peak/off-peak exists) */
  inputPer1M: number;
  /** USD per 1,000,000 standard output tokens (peak rate when peak/off-peak exists) */
  outputPer1M: number;
  /** USD per 1,000,000 cached input hit tokens (null if not published/applicable) */
  cachedInputHitPer1M: number | null;
  /** Multiplier applied to input/output tokens for async batch API (null if not published/applicable) */
  batchMultiplier: number | null;
  /** Optional off-peak input rate per 1M tokens (e.g., DeepSeek off-peak window) */
  offPeakInputPer1M?: number;
  /** Optional off-peak output rate per 1M tokens (e.g., DeepSeek off-peak window) */
  offPeakOutputPer1M?: number;
  /** Optional off-peak cache hit rate per 1M tokens */
  offPeakCachedInputHitPer1M?: number;
  /** True when live provider pricing could not be directly verified and needs manual browser check */
  needsManualCheck?: boolean;
  sourceUrl: string;
  checkedDate: string;
}

export interface ProviderMetadata {
  id: ProviderId;
  name: string;
  pricingUrl: string;
  checkedDate: string;
  isOpenWeightHosted?: boolean;
  needsManualCheck?: boolean;
}

export const PRICING_CHECKED_DATE = "2026-12-17";

export const PROVIDERS: Record<ProviderId, ProviderMetadata> = {
  openai: {
    id: "openai",
    name: "OpenAI",
    pricingUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  google: {
    id: "google",
    name: "Google (Gemini)",
    pricingUrl: "https://cloud.google.com/model-garden/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  mistral: {
    id: "mistral",
    name: "Mistral",
    pricingUrl: "https://docs.mistral.ai/inference/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
  },
  groq: {
    id: "groq",
    name: "Groq (Llama)",
    pricingUrl: "https://console.groq.com/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
    isOpenWeightHosted: true,
    needsManualCheck: true,
  },
};

export const MODEL_PRICING: ModelPricing[] = [
  // OpenAI
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-6.3 Astra",
    sizeTier: "flagship",
    inputPer1M: 8.0,
    outputPer1M: 40.0,
    cachedInputHitPer1M: 0.4,
    batchMultiplier: 0.6, // 8h background window is 40% below standard (2h is 30% below)
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-6.2 Sol",
    sizeTier: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cachedInputHitPer1M: 0.1,
    batchMultiplier: 0.6,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-6 Luna",
    sizeTier: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cachedInputHitPer1M: 0.01,
    batchMultiplier: 0.6,
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // Anthropic
  {
    id: "claude-opus-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude Opus 5.5",
    sizeTier: "flagship",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cachedInputHitPer1M: 0.2,
    batchMultiplier: 0.5,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-sonnet-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude Sonnet 5.5",
    sizeTier: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cachedInputHitPer1M: 0.1,
    batchMultiplier: 0.5,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-haiku-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude Haiku 5.5",
    sizeTier: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cachedInputHitPer1M: 0.01,
    batchMultiplier: 0.5,
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // Google (Gemini)
  {
    id: "gemini-4-carbon",
    provider: "google",
    providerName: "Google (Gemini)",
    name: "Gemini 4 Carbon",
    sizeTier: "flagship",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cachedInputHitPer1M: null,
    batchMultiplier: null,
    sourceUrl: "https://cloud.google.com/model-garden/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-4-neon",
    provider: "google",
    providerName: "Google (Gemini)",
    name: "Gemini 4 Neon",
    sizeTier: "mid",
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    cachedInputHitPer1M: 0.15,
    batchMultiplier: null,
    sourceUrl: "https://cloud.google.com/model-garden/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-4-hydrogen",
    provider: "google",
    providerName: "Google (Gemini)",
    name: "Gemini 4 Hydrogen",
    sizeTier: "small",
    inputPer1M: 1.5,
    outputPer1M: 7.5,
    cachedInputHitPer1M: 0.075,
    batchMultiplier: null,
    sourceUrl: "https://cloud.google.com/model-garden/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // Mistral
  {
    id: "mistral-large-4",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Large 4",
    sizeTier: "flagship",
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    cachedInputHitPer1M: 0.07,
    batchMultiplier: null,
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "mistral-medium-3.5",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Medium 3.5",
    sizeTier: "mid",
    inputPer1M: 1.5,
    outputPer1M: 7.5,
    cachedInputHitPer1M: null,
    batchMultiplier: null,
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "ministral-3-3b",
    provider: "mistral",
    providerName: "Mistral",
    name: "Ministral 3 (3B)",
    sizeTier: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.1,
    cachedInputHitPer1M: null,
    batchMultiplier: null,
    sourceUrl: "https://docs.mistral.ai/inference/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },

  // DeepSeek
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek V4 Pro",
    sizeTier: "flagship",
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    cachedInputHitPer1M: 0.044,
    batchMultiplier: null,
    offPeakInputPer1M: 0.66,
    offPeakOutputPer1M: 1.98,
    offPeakCachedInputHitPer1M: 0.022,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "deepseek-v4.1-flash",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek V4.1 Flash",
    sizeTier: "mid",
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    cachedInputHitPer1M: 0.006,
    batchMultiplier: null,
    offPeakInputPer1M: 0.15,
    offPeakOutputPer1M: 0.6,
    offPeakCachedInputHitPer1M: 0.003,
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedDate: PRICING_CHECKED_DATE,
  },

  {
    id: "llama-3.3-70b-groq",
    provider: "groq",
    providerName: "Groq (Llama)",
    name: "Llama 3.3 70B Versatile",
    sizeTier: "mid",
    inputPer1M: 0.59,
    outputPer1M: 0.79,
    cachedInputHitPer1M: null,
    batchMultiplier: null,
    needsManualCheck: true,
    sourceUrl: "https://console.groq.com/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "llama-3.1-8b-groq",
    provider: "groq",
    providerName: "Groq (Llama)",
    name: "Llama 3.1 8B Instant",
    sizeTier: "small",
    inputPer1M: 0.05,
    outputPer1M: 0.08,
    cachedInputHitPer1M: null,
    batchMultiplier: null,
    needsManualCheck: true,
    sourceUrl: "https://console.groq.com/docs/pricing",
    checkedDate: PRICING_CHECKED_DATE,
  },
];

export const MODEL_PRICING_BY_ID: Record<string, ModelPricing> =
  Object.fromEntries(MODEL_PRICING.map((model) => [model.id, model]));

export function getModelPricing(modelId: string): ModelPricing | undefined {
  return MODEL_PRICING_BY_ID[modelId];
}
