import { MODEL_PRICING, type ModelPricing, type ModelQualityTier } from "./pricing";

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
export type QualityTier = ModelQualityTier;

const TIER_RANK: Record<QualityTier, number> = {
  frontier: 3,
  mid: 2,
  light: 1,
};

export interface TaskTierMapping {
  taskType: TaskType;
  benchmarkUrl: string;
  judgmentNote: string;
  tiersByModelId: Readonly<Record<string, QualityTier>>;
}

export const MODEL_QUALITY_TIERS_BY_ID: Readonly<Record<string, QualityTier>> =
  Object.fromEntries(
    MODEL_PRICING.map((model) => [model.id, model.qualityTier]),
  );

export const MODEL_TIER_EVIDENCE_BY_ID: Readonly<Record<string, string>> =
  Object.fromEntries(
    MODEL_PRICING.map((model) => [model.id, model.tierEvidenceUrl]),
  );

function createTaskTierMapping(
  taskType: TaskType,
  benchmarkUrl: string,
  judgmentNote: string,
): TaskTierMapping {
  return {
    taskType,
    benchmarkUrl,
    judgmentNote,
    tiersByModelId: MODEL_QUALITY_TIERS_BY_ID,
  };
}

export const TASK_TIER_MAPPINGS: Record<TaskType, TaskTierMapping> = {
  chat: createTaskTierMapping(
    "chat",
    "https://huggingface.co/spaces/lmarena-ai/arena-leaderboard",
    "General chat tiers are a starting point; custom prompts still need user evaluations.",
  ),
  "classification/extraction": createTaskTierMapping(
    "classification/extraction",
    "https://huggingface.co/spaces/lmarena-ai/arena-leaderboard",
    "Light models may suit narrow extraction when outputs are validated; complex schemas need evaluation.",
  ),
  summarisation: createTaskTierMapping(
    "summarisation",
    "https://huggingface.co/spaces/lmarena-ai/arena-leaderboard",
    "Summary faithfulness on long or nuanced documents should be evaluated before downgrading.",
  ),
  "code generation": createTaskTierMapping(
    "code generation",
    "https://www.swebench.com/",
    "Coding tiers are coarse; verify suggested changes with tests and workload-specific evaluations.",
  ),
  "RAG/Q&A": createTaskTierMapping(
    "RAG/Q&A",
    "https://huggingface.co/spaces/lmarena-ai/arena-leaderboard",
    "RAG accuracy also depends on retrieval and grounding, which these model tiers do not measure.",
  ),
  "agentic/multi-step": createTaskTierMapping(
    "agentic/multi-step",
    "https://swe-bench-live.github.io/",
    "Multi-step tool loops can compound errors; evaluate guardrails and retries before downgrading.",
  ),
};

export function getModelQualityTier(
  modelId: string,
  taskType: TaskType,
): QualityTier {
  const tier = TASK_TIER_MAPPINGS[taskType].tiersByModelId[modelId];
  if (!tier) {
    throw new Error(`Unknown model ID in task tier mapping: ${modelId}`);
  }
  return tier;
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
