export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export type ModelSizeTier = "flagship" | "mid" | "small";
export type ModelQualityTier = "frontier" | "mid" | "light";

export const QUALITY_TIER_BY_SIZE: Record<ModelSizeTier, ModelQualityTier> = {
  flagship: "frontier",
  mid: "mid",
  small: "light",
};

export interface ModelPricing {
  id: string;
  provider: ProviderId;
  providerName: string;
  name: string;
  sizeTier: ModelSizeTier;
  qualityTier: ModelQualityTier;
  /** USD per 1,000,000 standard input tokens. */
  inputPer1M: number;
  /** USD per 1,000,000 standard output tokens. */
  outputPer1M: number;
  /** USD per 1,000,000 cached input hit tokens; null when unpublished. */
  cachedInputHitPer1M: number | null;
  /** Batch API input/output multiplier; null when no public rate is published. */
  batchMultiplier: number | null;
  /** Explains pricing features that are not publicly priced for this model. */
  pricingNotes?: string;
  /** Optional off-peak rates; standard calculations use peak rates. */
  offPeakInputPer1M?: number;
  offPeakOutputPer1M?: number;
  offPeakCachedInputHitPer1M?: number;
  /** Retained for compatibility; catalog models with this flag are not selectable. */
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
  /** Tier slots intentionally absent from MODEL_PRICING, with a user-facing reason. */
  unsupportedModelTiers?: Partial<Record<ModelSizeTier, string>>;
}

export const PRICING_CHECKED_DATE = "2026-12-20";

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
    pricingUrl: "https://aistudio.google.com/docs/pricing",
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
    unsupportedModelTiers: {
      small:
        "No separate small-tier API model is listed in DeepSeek's public model and pricing catalog.",
    },
  },
  groq: {
    id: "groq",
    name: "Groq (Hosted open-weight)",
    pricingUrl: "https://console.groq.com/docs/models",
    checkedDate: PRICING_CHECKED_DATE,
    isOpenWeightHosted: true,
    unsupportedModelTiers: {
      small:
        "Groq lists Llama 3.1 8B as Contact Sales; no public token price is available, so it is not selectable.",
    },
  },
};

export const MODEL_PRICING: ModelPricing[] = [
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-6.3 Astra",
    sizeTier: "flagship",
    qualityTier: "frontier",
    inputPer1M: 8.0,
    outputPer1M: 40.0,
    cachedInputHitPer1M: 0.4,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.openai.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-6.2 Sol",
    sizeTier: "mid",
    qualityTier: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cachedInputHitPer1M: 0.1,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.openai.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-6 Luna",
    sizeTier: "small",
    qualityTier: "light",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cachedInputHitPer1M: 0.01,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.openai.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-opus-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude Opus 5.5",
    sizeTier: "flagship",
    qualityTier: "frontier",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cachedInputHitPer1M: 0.2,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.anthropic.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-sonnet-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude Sonnet 5.5",
    sizeTier: "mid",
    qualityTier: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cachedInputHitPer1M: 0.1,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.anthropic.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-haiku-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude Haiku 5.5",
    sizeTier: "small",
    qualityTier: "light",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cachedInputHitPer1M: 0.01,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.anthropic.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-4-carbon",
    provider: "google",
    providerName: "Google (Gemini)",
    name: "Gemini 4 Carbon",
    sizeTier: "flagship",
    qualityTier: "frontier",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cachedInputHitPer1M: 0.2,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.google.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-4-neon",
    provider: "google",
    providerName: "Google (Gemini)",
    name: "Gemini 4 Neon",
    sizeTier: "mid",
    qualityTier: "mid",
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    cachedInputHitPer1M: 0.15,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.google.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-4-hydrogen",
    provider: "google",
    providerName: "Google (Gemini)",
    name: "Gemini 4 Hydrogen",
    sizeTier: "small",
    qualityTier: "light",
    inputPer1M: 1.5,
    outputPer1M: 7.5,
    cachedInputHitPer1M: 0.075,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.google.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "mistral-large-4",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Large 4",
    sizeTier: "flagship",
    qualityTier: "frontier",
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    cachedInputHitPer1M: 0.07,
    batchMultiplier: 0.5,
    sourceUrl: PROVIDERS.mistral.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "mistral-small-4",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Small 4",
    sizeTier: "mid",
    qualityTier: "mid",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cachedInputHitPer1M: null,
    batchMultiplier: 0.5,
    pricingNotes:
      "No cached-input price is published on the pricing page; Mistral's Batch Processing docs list a 50% discount.",
    sourceUrl: PROVIDERS.mistral.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "ministral-3-3b",
    provider: "mistral",
    providerName: "Mistral",
    name: "Ministral 3 (3B)",
    sizeTier: "small",
    qualityTier: "light",
    inputPer1M: 0.1,
    outputPer1M: 0.1,
    cachedInputHitPer1M: null,
    batchMultiplier: 0.5,
    pricingNotes:
      "No cached-input price is published on the pricing page; Mistral's Batch Processing docs list a 50% discount.",
    sourceUrl: PROVIDERS.mistral.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek V4 Pro",
    sizeTier: "flagship",
    qualityTier: "frontier",
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    cachedInputHitPer1M: 0.044,
    batchMultiplier: null,
    pricingNotes:
      "The current public pricing page does not publish a Batch API discount multiplier; baseline rates use peak prices.",
    offPeakInputPer1M: 0.66,
    offPeakOutputPer1M: 1.98,
    offPeakCachedInputHitPer1M: 0.022,
    sourceUrl: PROVIDERS.deepseek.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek V4.1 Flash",
    sizeTier: "mid",
    qualityTier: "mid",
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    cachedInputHitPer1M: 0.006,
    batchMultiplier: null,
    pricingNotes:
      "The current public pricing page does not publish a Batch API discount multiplier; baseline rates use peak prices.",
    offPeakInputPer1M: 0.15,
    offPeakOutputPer1M: 0.6,
    offPeakCachedInputHitPer1M: 0.003,
    sourceUrl: PROVIDERS.deepseek.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "openai/gpt-oss-120b",
    provider: "groq",
    providerName: "Groq (Hosted open-weight)",
    name: "OpenAI GPT-OSS 120B (Groq)",
    sizeTier: "flagship",
    qualityTier: "frontier",
    inputPer1M: 0.33,
    outputPer1M: 0.71,
    cachedInputHitPer1M: null,
    batchMultiplier: null,
    pricingNotes:
      "Groq does not publish cached-input or Batch API rates for this model.",
    sourceUrl: PROVIDERS.groq.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
  {
    id: "openai/gpt-oss-20b",
    provider: "groq",
    providerName: "Groq (Hosted open-weight)",
    name: "OpenAI GPT-OSS 20B (Groq)",
    sizeTier: "mid",
    qualityTier: "mid",
    inputPer1M: 0.17,
    outputPer1M: 0.36,
    cachedInputHitPer1M: null,
    batchMultiplier: null,
    pricingNotes:
      "Groq does not publish cached-input or Batch API rates for this model.",
    sourceUrl: PROVIDERS.groq.pricingUrl,
    checkedDate: PRICING_CHECKED_DATE,
  },
];

export const MODEL_PRICING_BY_ID: Record<string, ModelPricing> =
  Object.fromEntries(MODEL_PRICING.map((model) => [model.id, model]));

export function getModelPricing(modelId: string): ModelPricing | undefined {
  return MODEL_PRICING_BY_ID[modelId];
}
