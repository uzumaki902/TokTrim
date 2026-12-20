import { MODEL_PRICING, ModelPricing, getModelPricing } from "./pricing";
import {
  QualityRequirement,
  QualityTier,
  TaskType,
  getModelQualityTier,
  getQualifyingModels,
} from "./tiers";

export const METERLINE_COMMITTED_DISCOUNT_RATE = 0.2; // Flat 20% off list price (stated assumption)
export const METERLINE_CTA_THRESHOLD_MONTHLY = 1000; // Surface Meterline prominently above $1,000/mo saved
export const ALREADY_EFFICIENT_THRESHOLD_MONTHLY = 50; // Honest "already efficient" state under $50/mo saved
export const ASSUMED_CACHE_USES_PER_WRITE = 10; // One write followed by nine cache reads.

/**
 * Planning estimates for the share of requests simple enough to route to a
 * light model. These are assumptions, not measured per-customer traffic shares.
 */
export const DEFAULT_ROUTING_EASY_SHARE_BY_TASK: Record<TaskType, number> = {
  chat: 0.3, // Simple greetings, FAQs, and routing clarifications
  "classification/extraction": 0.35, // Straightforward single-label or flat-schema items
  summarisation: 0.25, // Short, single-document summaries
  "RAG/Q&A": 0.3, // Direct lookup answers grounded in retrieved context
  "code generation": 0.15, // Boilerplate, docstrings, simple type fixes
  "agentic/multi-step": 0.0, // Disabled by default: small models compound errors across tool loops
};

export interface WorkloadLineInput {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that are a repeated prefix (0 to 1) */
  repeatedPrefixShare: number;
  /** Share of requests that can wait up to 24 hours for batch pricing (0 to 1) */
  batchShare: number;
  /** Optional override for routing easy-request split (0 to 1) */
  routingEasyShareOverride?: number;
}

export interface ModelOptionComparison {
  modelId: string;
  modelName: string;
  providerName: string;
  qualityTier: QualityTier;
  monthlyCost: number;
  monthlySavingsVsCurrent: number;
  tradeoffNote: string;
  needsManualCheck: boolean;
}

export interface LeverBreakdown {
  downgrade: number;
  caching: number;
  batch: number;
  routing: number;
  committedCapacity: number;
}

export interface WorkloadLineResult {
  lineId: string;
  label: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  currentModel: {
    id: string;
    name: string;
    providerName: string;
    qualityTier: QualityTier;
    needsManualCheck: boolean;
  };
  recommendedModel: {
    id: string;
    name: string;
    providerName: string;
    qualityTier: QualityTier;
    needsManualCheck: boolean;
  };
  currentMonthlyCost: number;
  optimizedMonthlyCostBeforeMeterline: number;
  optimizedMonthlyCostWithMeterline: number;
  monthlySavingsBeforeMeterline: number;
  monthlySavingsWithMeterline: number;
  annualSavingsWithMeterline: number;
  levers: LeverBreakdown;
  routingAssumption: {
    easyShare: number;
    routedModelName: string | null;
    rationale: string;
  };
  reason: string;
  topThreeOptions: ModelOptionComparison[];
  isAlreadyEfficient: boolean;
  appliedOrder: string[];
}

export interface CostEngineReport {
  lines: WorkloadLineResult[];
  totals: {
    currentMonthlyCost: number;
    optimizedMonthlyCostBeforeMeterline: number;
    optimizedMonthlyCostWithMeterline: number;
    monthlySavingsBeforeMeterline: number;
    monthlySavingsWithMeterline: number;
    annualSavingsWithMeterline: number;
    levers: LeverBreakdown;
  };
  status:
    | "high-savings"
    | "moderate-savings"
    | "already-efficient"
    | "higher-cost-required";
  shouldSurfaceMeterline: boolean;
  appliedOrderRationale: string;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

// Carry sub-cent rounding through the applied stages so displayed levers reconcile.
function roundLeverBreakdown(levers: LeverBreakdown): LeverBreakdown {
  let roundingRemainder = 0;
  const rounded: LeverBreakdown = {
    downgrade: 0,
    caching: 0,
    batch: 0,
    routing: 0,
    committedCapacity: 0,
  };

  for (const lever of [
    "downgrade",
    "routing",
    "caching",
    "batch",
    "committedCapacity",
  ] as const) {
    const adjustedValue = levers[lever] + roundingRemainder;
    rounded[lever] = roundCurrency(adjustedValue);
    roundingRemainder = adjustedValue - rounded[lever];
  }

  return rounded;
}

export function calculateStandardMonthlyCost(
  model: ModelPricing,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  const reqs = Math.max(0, requestsPerMonth);
  const inputTokensM = (reqs * Math.max(0, avgInputTokens)) / 1_000_000;
  const outputTokensM = (reqs * Math.max(0, avgOutputTokens)) / 1_000_000;
  return inputTokensM * model.inputPer1M + outputTokensM * model.outputPer1M;
}

interface OptimizedModelCost {
  cachingSavings: number;
  batchSavings: number;
  costAfterBatch: number;
}

function calculateOptimizedModelCost(
  model: ModelPricing,
  inputTokensM: number,
  outputTokensM: number,
  prefixShare: number,
  batchShare: number,
): OptimizedModelCost {
  const standardInputCost = inputTokensM * model.inputPer1M;
  const outputCost = outputTokensM * model.outputPer1M;
  const baseCost = standardInputCost + outputCost;

  let cachingSavings = 0;
  if (
    prefixShare > 0 &&
    model.cachedInputHitPer1M !== null &&
    model.cachedInputWritePer1M !== null
  ) {
    const usesPerWrite = ASSUMED_CACHE_USES_PER_WRITE;
    const effectiveCachedRate =
      (model.cachedInputWritePer1M +
        model.cachedInputHitPer1M * (usesPerWrite - 1)) /
      usesPerWrite;
    const repeatedPrefixTokensM = inputTokensM * prefixShare;
    cachingSavings =
      repeatedPrefixTokensM * (model.inputPer1M - effectiveCachedRate);
  }

  const costAfterCaching = Math.max(0, baseCost - cachingSavings);
  const batchSavings =
    batchShare > 0 &&
    model.batchMultiplier !== null &&
    model.batchMultiplier < 1
      ? costAfterCaching * batchShare * (1 - model.batchMultiplier)
      : 0;

  return {
    cachingSavings,
    batchSavings,
    costAfterBatch: Math.max(0, costAfterCaching - batchSavings),
  };
}

function getCheapestLightModel(
  taskType: TaskType,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  prefixShare: number,
  batchShare: number,
): ModelPricing | undefined {
  const lightModels = MODEL_PRICING.filter(
    (m) =>
      getModelQualityTier(m.id, taskType) === "light" && !m.needsManualCheck,
  );
  if (lightModels.length === 0) return undefined;

  const inputTokensM =
    (requestsPerMonth * avgInputTokens) / 1_000_000;
  const outputTokensM =
    (requestsPerMonth * avgOutputTokens) / 1_000_000;
  return [...lightModels].sort(
    (a, b) =>
      calculateOptimizedModelCost(
        a,
        inputTokensM,
        outputTokensM,
        prefixShare,
        batchShare,
      ).costAfterBatch -
      calculateOptimizedModelCost(
        b,
        inputTokensM,
        outputTokensM,
        prefixShare,
        batchShare,
      ).costAfterBatch,
  )[0];
}

function buildTradeoffNote(
  model: ModelPricing,
  currentModel: ModelPricing,
  taskType: TaskType,
): string {
  if (model.id === currentModel.id) {
    return "Your current model — no migration or prompt re-testing needed.";
  }
  const tier = getModelQualityTier(model.id, taskType);
  if (tier === "light") {
    return "Lowest unit cost; run your own evals on edge cases before switching production traffic.";
  }
  if (tier === "mid") {
    return "Strong balance of quality and cost for standard workloads; spot-check complex outputs.";
  }
  return "Maintains frontier-tier capability while changing provider/pricing structure.";
}

export function calculateLineCost(line: WorkloadLineInput): WorkloadLineResult {
  const currentModel = getModelPricing(line.modelId);
  if (!currentModel) {
    throw new Error(
      `Unknown model ID in workload line "${line.label}": ${line.modelId}`,
    );
  }

  const reqs = Math.max(0, line.requestsPerMonth);
  const avgIn = Math.max(0, line.avgInputTokens);
  const avgOut = Math.max(0, line.avgOutputTokens);
  const prefixShare = clamp01(line.repeatedPrefixShare);
  const batchShare = clamp01(line.batchShare);

  const inputTokensM = (reqs * avgIn) / 1_000_000;
  const outputTokensM = (reqs * avgOut) / 1_000_000;

  // Step 1: Baseline current monthly spend (list prices, no discounts)
  const currentMonthlyCost = calculateStandardMonthlyCost(
    currentModel,
    reqs,
    avgIn,
    avgOut,
  );

  // Step 2: Choose the cheapest model meeting the task and quality requirement.
  const qualifyingModels = getQualifyingModels(
    line.taskType,
    line.qualityRequirement,
  ).sort(
    (a, b) =>
      calculateStandardMonthlyCost(a, reqs, avgIn, avgOut) -
      calculateStandardMonthlyCost(b, reqs, avgIn, avgOut),
  );

  const cheapestQualifying = qualifyingModels[0];
  if (!cheapestQualifying) {
    throw new Error(
      `No model meets the "${line.qualityRequirement}" requirement for ${line.taskType}.`,
    );
  }
  const cheapestCost = calculateStandardMonthlyCost(
    cheapestQualifying,
    reqs,
    avgIn,
    avgOut,
  );

  const recommendedModel = cheapestQualifying;
  const downgradeSavings = currentMonthlyCost - cheapestCost;

  // Caching and batch pricing apply only to the selected target and any routed model.
  const recommendedModelCost = calculateOptimizedModelCost(
    recommendedModel,
    inputTokensM,
    outputTokensM,
    prefixShare,
    batchShare,
  );

  // Step 3: Split list-price traffic; frontier-locked workloads stay on the target.
  const recommendedTier = getModelQualityTier(
    recommendedModel.id,
    line.taskType,
  );
  const assumedEasyShare =
    line.routingEasyShareOverride !== undefined
      ? clamp01(line.routingEasyShareOverride)
      : DEFAULT_ROUTING_EASY_SHARE_BY_TASK[line.taskType];

  let routingSavings = 0;
  let routedModelName: string | null = null;
  let routedModelCost: OptimizedModelCost | undefined;
  let routedModelStandardCost = 0;
  let routingRationale =
    "Routing skipped because the recommended model is already in the light tier.";

  // This planning split lets only the assumed easy share use a light model.
  // It is not a measured quality guarantee; frontier-locked workloads opt out.
  if (
    recommendedTier !== "light" &&
    assumedEasyShare > 0 &&
    line.qualityRequirement !== "must stay frontier"
  ) {
    const lightCandidate = getCheapestLightModel(
      line.taskType,
      reqs,
      avgIn,
      avgOut,
      prefixShare,
      batchShare,
    );
    if (lightCandidate) {
      const lightCandidateCost = calculateOptimizedModelCost(
        lightCandidate,
        inputTokensM,
        outputTokensM,
        prefixShare,
        batchShare,
      );

      if (
        lightCandidateCost.costAfterBatch <
        recommendedModelCost.costAfterBatch
      ) {
        routedModelStandardCost = calculateStandardMonthlyCost(
          lightCandidate,
          reqs,
          avgIn,
          avgOut,
        );
        routingSavings =
          (cheapestCost - routedModelStandardCost) * assumedEasyShare;
        routedModelCost = lightCandidateCost;
        routedModelName = lightCandidate.name;
        routingRationale = `Assumes ${Math.round(
          assumedEasyShare * 100,
        )}% of easy ${line.taskType} requests route to ${lightCandidate.name} while ${Math.round(
          (1 - assumedEasyShare) * 100,
        )}% stay on ${recommendedModel.name}; both sides include their own cache and batch pricing.`;
      } else {
        routingRationale =
          "No verified light model is cheaper after its own cache and batch pricing.";
      }
    }
  } else if (line.qualityRequirement === "must stay frontier") {
    routingRationale =
      "Routing is disabled because this workload requires frontier quality for every request.";
  } else if (recommendedTier === "light") {
    routingRationale =
      "Routing skipped because the recommended model is already in the light tier.";
  } else if (assumedEasyShare === 0) {
    routingRationale = `Routing is disabled for ${line.taskType} workloads to avoid compounding errors across multi-step tool calls.`;
  }

  const appliedEasyShare = routedModelName ? assumedEasyShare : 0;
  const targetShare = 1 - appliedEasyShare;
  const cachingSavings =
    recommendedModelCost.cachingSavings * targetShare +
    (routedModelCost?.cachingSavings ?? 0) * appliedEasyShare;
  const batchSavings =
    recommendedModelCost.batchSavings * targetShare +
    (routedModelCost?.batchSavings ?? 0) * appliedEasyShare;
  const optimizedMonthlyCostBeforeMeterline =
    recommendedModelCost.costAfterBatch * targetShare +
    (routedModelCost?.costAfterBatch ?? 0) * appliedEasyShare;

  const committedCapacitySavings =
    optimizedMonthlyCostBeforeMeterline * METERLINE_COMMITTED_DISCOUNT_RATE;
  const optimizedMonthlyCostWithMeterline = Math.max(
    0,
    optimizedMonthlyCostBeforeMeterline - committedCapacitySavings,
  );

  const monthlySavingsBeforeMeterline =
    currentMonthlyCost - optimizedMonthlyCostBeforeMeterline;
  const monthlySavingsWithMeterline =
    currentMonthlyCost - optimizedMonthlyCostWithMeterline;

  const topThreeOptions: ModelOptionComparison[] = qualifyingModels
    .slice(0, 3)
    .map((model) => {
      const monthlyCost = calculateStandardMonthlyCost(
        model,
        reqs,
        avgIn,
        avgOut,
      );
      return {
        modelId: model.id,
        modelName: model.name,
        providerName: model.providerName,
        qualityTier: getModelQualityTier(model.id, line.taskType),
        monthlyCost: roundCurrency(monthlyCost),
        monthlySavingsVsCurrent: roundCurrency(
          currentMonthlyCost - monthlyCost,
        ),
        tradeoffNote: buildTradeoffNote(model, currentModel, line.taskType),
        needsManualCheck: Boolean(model.needsManualCheck),
      };
    });

  const reason =
    downgradeSavings > 0
      ? `Switching from ${currentModel.name} to ${recommendedModel.name} keeps ${line.taskType} within your "${line.qualityRequirement}" tier while saving $${roundCurrency(downgradeSavings).toFixed(2)}/mo before caching, batch, and routing.`
      : downgradeSavings < 0
        ? `Switching from ${currentModel.name} to ${recommendedModel.name} is required to meet "${line.qualityRequirement}" for ${line.taskType}; the model change adds $${roundCurrency(-downgradeSavings).toFixed(2)}/mo before caching, batch, and routing.`
        : `${currentModel.name} is already the lowest-cost qualifying model for ${line.taskType} at "${line.qualityRequirement}"; savings come from caching, batching, routing, or committed capacity.`;

  return {
    lineId: line.id,
    label: line.label,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    currentModel: {
      id: currentModel.id,
      name: currentModel.name,
      providerName: currentModel.providerName,
      qualityTier: getModelQualityTier(currentModel.id, line.taskType),
      needsManualCheck: Boolean(currentModel.needsManualCheck),
    },
    recommendedModel: {
      id: recommendedModel.id,
      name: recommendedModel.name,
      providerName: recommendedModel.providerName,
      qualityTier: recommendedTier,
      needsManualCheck: Boolean(recommendedModel.needsManualCheck),
    },
    currentMonthlyCost: roundCurrency(currentMonthlyCost),
    optimizedMonthlyCostBeforeMeterline: roundCurrency(
      optimizedMonthlyCostBeforeMeterline,
    ),
    optimizedMonthlyCostWithMeterline: roundCurrency(
      optimizedMonthlyCostWithMeterline,
    ),
    monthlySavingsBeforeMeterline: roundCurrency(monthlySavingsBeforeMeterline),
    monthlySavingsWithMeterline: roundCurrency(monthlySavingsWithMeterline),
    annualSavingsWithMeterline: roundCurrency(monthlySavingsWithMeterline * 12),
    levers: roundLeverBreakdown({
      downgrade: downgradeSavings,
      caching: cachingSavings,
      batch: batchSavings,
      routing: routingSavings,
      committedCapacity: committedCapacitySavings,
    }),
    routingAssumption: {
      easyShare: appliedEasyShare,
      routedModelName,
      rationale: routingRationale,
    },
    reason,
    topThreeOptions,
    isAlreadyEfficient:
      monthlySavingsWithMeterline >= 0 &&
      monthlySavingsWithMeterline < ALREADY_EFFICIENT_THRESHOLD_MONTHLY,
    appliedOrder: [
      "1. Baseline current model list price",
      "2. Select the cheapest model meeting the quality requirement",
      "3. Split the assumed easy-request share to a light model",
      "4. Apply each model's assumed cache writes and reads",
      "5. Apply batch discount to the eligible share on each model",
      "6. Apply Meterline's flat 20% discount to remaining spend",
    ],
  };
}

export function calculateWorkloadReport(
  lines: WorkloadLineInput[],
): CostEngineReport {
  const lineResults = lines.map(calculateLineCost);

  const totals = lineResults.reduce(
    (acc, line) => {
      acc.currentMonthlyCost += line.currentMonthlyCost;
      acc.optimizedMonthlyCostBeforeMeterline +=
        line.optimizedMonthlyCostBeforeMeterline;
      acc.optimizedMonthlyCostWithMeterline +=
        line.optimizedMonthlyCostWithMeterline;
      acc.monthlySavingsBeforeMeterline += line.monthlySavingsBeforeMeterline;
      acc.monthlySavingsWithMeterline += line.monthlySavingsWithMeterline;
      acc.annualSavingsWithMeterline += line.annualSavingsWithMeterline;
      acc.levers.downgrade += line.levers.downgrade;
      acc.levers.caching += line.levers.caching;
      acc.levers.batch += line.levers.batch;
      acc.levers.routing += line.levers.routing;
      acc.levers.committedCapacity += line.levers.committedCapacity;
      return acc;
    },
    {
      currentMonthlyCost: 0,
      optimizedMonthlyCostBeforeMeterline: 0,
      optimizedMonthlyCostWithMeterline: 0,
      monthlySavingsBeforeMeterline: 0,
      monthlySavingsWithMeterline: 0,
      annualSavingsWithMeterline: 0,
      levers: {
        downgrade: 0,
        caching: 0,
        batch: 0,
        routing: 0,
        committedCapacity: 0,
      },
    },
  );

  totals.currentMonthlyCost = roundCurrency(totals.currentMonthlyCost);
  totals.optimizedMonthlyCostBeforeMeterline = roundCurrency(
    totals.optimizedMonthlyCostBeforeMeterline,
  );
  totals.optimizedMonthlyCostWithMeterline = roundCurrency(
    totals.optimizedMonthlyCostWithMeterline,
  );
  totals.monthlySavingsBeforeMeterline = roundCurrency(
    totals.monthlySavingsBeforeMeterline,
  );
  totals.monthlySavingsWithMeterline = roundCurrency(
    totals.monthlySavingsWithMeterline,
  );
  totals.annualSavingsWithMeterline = roundCurrency(
    totals.annualSavingsWithMeterline,
  );
  totals.levers = roundLeverBreakdown(totals.levers);

  const shouldSurfaceMeterline =
    totals.monthlySavingsWithMeterline >= METERLINE_CTA_THRESHOLD_MONTHLY;
  const status: CostEngineReport["status"] =
    totals.monthlySavingsWithMeterline < 0
      ? "higher-cost-required"
      : totals.monthlySavingsWithMeterline <
          ALREADY_EFFICIENT_THRESHOLD_MONTHLY
      ? "already-efficient"
      : shouldSurfaceMeterline
        ? "high-savings"
        : "moderate-savings";

  return {
    lines: lineResults,
    totals,
    status,
    shouldSurfaceMeterline,
    appliedOrderRationale:
      "The engine first selects the lowest-cost model that satisfies the requested quality tier; if this is an upgrade, the model-change lever is negative. It then splits the assumed easy-request share at list rates, applies cache economics separately to the target and routed model branches (assuming one cache write followed by nine reads per ten uses), applies each branch's published batch multiplier only to its eligible post-cache share, and applies Meterline's flat 20% committed-capacity discount to the remaining spend. Each lever is the difference between adjacent stages, so savings are sequential and do not overlap. Routing is an estimate for non-frontier-locked workloads; set its override to zero when every request must use the target model.",
  };
}
