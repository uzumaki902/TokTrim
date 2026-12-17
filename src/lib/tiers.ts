import { MODEL_PRICING, ModelPricing } from "./pricing";

export const TASK_TYPES = [
  "chat",
  "classification/extraction",
  "summarisation",
  "code generation",
  "RAG/Q&A",
  "agentic/multi-step",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "must stay frontier",
  "good enough is fine",
  "cheapest that works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export type QualityTier = "frontier" | "mid" | "light";

const TIER_RANK: Record<QualityTier, number> = {
  frontier: 3,
  mid: 2,
  light: 1,
};

export interface TaskTierMapping {
  taskType: TaskType;
  benchmarkUrl: string;
  judgmentNote: string;
  tiersByModelId: Record<string, QualityTier>;
}

const DEFAULT_TIERS_BY_MODEL: Record<string, QualityTier> = {
  "gpt-6.3-astra": "frontier",
  "gpt-6.2-sol": "mid",
  "gpt-6-luna": "light",
  "claude-opus-5.5": "frontier",
  "claude-sonnet-5.5": "mid",
  "claude-haiku-5.5": "light",
  "gemini-4-carbon": "frontier",
  "gemini-4-neon": "mid",
  "gemini-4-hydrogen": "light",
  "mistral-large-4": "mid",
  "mistral-medium-3.5": "mid",
  "mistral-small-4": "light",
  "ministral-3-3b": "light",
  "deepseek-v4-pro": "frontier",
  "deepseek-v4.1-flash": "mid",
  "llama-3.3-70b-groq": "mid",
  "llama-3.1-8b-groq": "light",
};

export const TASK_TIER_MAPPINGS: Record<TaskType, TaskTierMapping> = {
  chat: {
    taskType: "chat",
    benchmarkUrl: "https://huggingface.co/spaces/lmarena-ai/arena-leaderboard",
    judgmentNote:
      "Conversational quality tiers reflect general arena/preference rankings; custom system personas still require user evals.",
    tiersByModelId: { ...DEFAULT_TIERS_BY_MODEL },
  },
  "classification/extraction": {
    taskType: "classification/extraction",
    benchmarkUrl: "https://huggingface.co/spaces/lmarena-ai/arena-leaderboard",
    judgmentNote:
      "Light models can handle narrow extraction/tagging when paired with strict output schema validation; complex nested schemas may need mid/frontier.",
    tiersByModelId: { ...DEFAULT_TIERS_BY_MODEL },
  },
  summarisation: {
    taskType: "summarisation",
    benchmarkUrl: "https://huggingface.co/spaces/lmarena-ai/arena-leaderboard",
    judgmentNote:
      "Summary faithfulness on long or nuanced documents should be spot-checked against domain evals before downgrading to light models.",
    tiersByModelId: { ...DEFAULT_TIERS_BY_MODEL },
  },
  "code generation": {
    taskType: "code generation",
    benchmarkUrl: "https://www.swebench.com/",
    judgmentNote:
      "Coding tiers weight SWE-bench / LiveCodeBench / Arena coding signals; light models are best limited to boilerplate or test-verified edits.",
    tiersByModelId: {
      ...DEFAULT_TIERS_BY_MODEL,
      "mistral-large-4": "mid",
      "mistral-medium-3.5": "mid",
    },
  },
  "RAG/Q&A": {
    taskType: "RAG/Q&A",
    benchmarkUrl: "https://huggingface.co/spaces/lmarena-ai/arena-leaderboard",
    judgmentNote:
      "RAG accuracy depends heavily on retrieval quality and context grounding; downgrade recommendations assume citations/context are present.",
    tiersByModelId: { ...DEFAULT_TIERS_BY_MODEL },
  },
  "agentic/multi-step": {
    taskType: "agentic/multi-step",
    benchmarkUrl: "https://swe-bench-live.github.io/",
    judgmentNote:
      "Multi-step tool loops compound error rates across turns; downgrading away from frontier/mid requires tool-call guardrails and retry limits.",
    tiersByModelId: { ...DEFAULT_TIERS_BY_MODEL },
  },
};

export function getModelQualityTier(
  modelId: string,
  taskType: TaskType,
): QualityTier {
  const mapping = TASK_TIER_MAPPINGS[taskType];
  return (
    mapping?.tiersByModelId[modelId] ?? DEFAULT_TIERS_BY_MODEL[modelId] ?? "mid"
  );
}

export function getAllowedTiersForRequirement(
  requirement: QualityRequirement,
): Set<QualityTier> {
  switch (requirement) {
    case "must stay frontier":
      return new Set<QualityTier>(["frontier"]);
    case "good enough is fine":
      return new Set<QualityTier>(["frontier", "mid"]);
    case "cheapest that works":
      return new Set<QualityTier>(["frontier", "mid", "light"]);
  }
}

export function isModelEligibleForTask(
  modelId: string,
  taskType: TaskType,
  requirement: QualityRequirement,
): boolean {
  const tier = getModelQualityTier(modelId, taskType);
  const allowed = getAllowedTiersForRequirement(requirement);
  return allowed.has(tier);
}

export function getQualifyingModels(
  taskType: TaskType,
  requirement: QualityRequirement,
  models: ModelPricing[] = MODEL_PRICING,
): ModelPricing[] {
  return models
    .filter((model) => isModelEligibleForTask(model.id, taskType, requirement))
    .sort((a, b) => {
      const avgRateA = (a.inputPer1M + a.outputPer1M) / 2;
      const avgRateB = (b.inputPer1M + b.outputPer1M) / 2;
      if (avgRateA !== avgRateB) return avgRateA - avgRateB;
      return (
        TIER_RANK[getModelQualityTier(a.id, taskType)] -
        TIER_RANK[getModelQualityTier(b.id, taskType)]
      );
    });
}
