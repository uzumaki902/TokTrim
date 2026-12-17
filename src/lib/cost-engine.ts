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

/**
 * Assumed share of "easy" requests that can be routed to a small/light model
 * when the primary model remains frontier or mid-tier.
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
  status: "high-savings" | "moderate-savings" | "already-efficient";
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

function getCheapestLightModel(
  taskType: TaskType,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): ModelPricing | undefined {
  const lightModels = MODEL_PRICING.filter(
    (m) =>
      getModelQualityTier(m.id, taskType) === "light" && !m.needsManualCheck,
  );
  if (lightModels.length === 0) return undefined;

  return [...lightModels].sort(
    (a, b) =>
      calculateStandardMonthlyCost(
        a,
        requestsPerMonth,
        avgInputTokens,
        avgOutputTokens,
      ) -
      calculateStandardMonthlyCost(
        b,
        requestsPerMonth,
        avgInputTokens,
        avgOutputTokens,
      ),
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

  // Step 2: Model downgrade — cheapest qualifying model meeting task & quality requirement
  const qualifyingModels = getQualifyingModels(
    line.taskType,
    line.qualityRequirement,
  ).sort(
    (a, b) =>
      calculateStandardMonthlyCost(a, reqs, avgIn, avgOut) -
      calculateStandardMonthlyCost(b, reqs, avgIn, avgOut),
  );

  const cheapestQualifying = qualifyingModels[0] ?? currentModel;
  const cheapestCost = calculateStandardMonthlyCost(
    cheapestQualifying,
    reqs,
    avgIn,
    avgOut,
  );

  // Never "downgrade" to a more expensive model than the user already runs
  const recommendedModel =
    cheapestCost < currentMonthlyCost ? cheapestQualifying : currentModel;

  const costAfterDowngrade = Math.min(currentMonthlyCost, cheapestCost);
  const downgradeSavings = Math.max(0, currentMonthlyCost - costAfterDowngrade);

  // Step 3: Prompt caching — applied ONLY to the recommended model's repeated input prefix
  let cachingSavings = 0;
  if (
    prefixShare > 0 &&
    recommendedModel.cachedInputHitPer1M !== null &&
    recommendedModel.cachedInputHitPer1M < recommendedModel.inputPer1M
  ) {
    const cachedInputTokensM = inputTokensM * prefixShare;
    cachingSavings =
      cachedInputTokensM *
      (recommendedModel.inputPer1M - recommendedModel.cachedInputHitPer1M);
  }
  const costAfterCaching = Math.max(0, costAfterDowngrade - cachingSavings);

  // Step 4: Batch pricing — applied to remaining uncached input + output on async-eligible share
  let batchSavings = 0;
  if (
    batchShare > 0 &&
    recommendedModel.batchMultiplier !== null &&
    recommendedModel.batchMultiplier < 1
  ) {
    const discountRate = 1 - recommendedModel.batchMultiplier;
    const uncachedInputCost =
      inputTokensM * (1 - prefixShare) * recommendedModel.inputPer1M +
      (recommendedModel.cachedInputHitPer1M !== null
        ? inputTokensM * prefixShare * recommendedModel.cachedInputHitPer1M
        : inputTokensM * prefixShare * recommendedModel.inputPer1M);
    const remainingOutputCost = outputTokensM * recommendedModel.outputPer1M;
    batchSavings =
      (uncachedInputCost + remainingOutputCost) * batchShare * discountRate;
  }
  const costAfterBatch = Math.max(0, costAfterCaching - batchSavings);

  // Step 5: Routing — send a conservative share of easy requests to the cheapest verified light model
  // Only applies when the recommended model is NOT already light tier (avoids double-counting).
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
  let routingRationale =
    "Routing skipped because the recommended model is already in the light tier.";

  if (recommendedTier !== "light" && assumedEasyShare > 0) {
    const lightCandidate = getCheapestLightModel(
      line.taskType,
      reqs,
      avgIn,
      avgOut,
    );
    if (lightCandidate) {
      const lightCostFull = calculateStandardMonthlyCost(
        lightCandidate,
        reqs,
        avgIn,
        avgOut,
      );

      if (lightCostFull < costAfterBatch) {
        routingSavings = (costAfterBatch - lightCostFull) * assumedEasyShare;
        routedModelName = lightCandidate.name;
        routingRationale = `Assumes ${Math.round(
          assumedEasyShare * 100,
        )}% of easy ${line.taskType} requests route to ${lightCandidate.name} while ${Math.round(
          (1 - assumedEasyShare) * 100,
        )}% stay on ${recommendedModel.name}.`;
      } else {
        routingRationale =
          "No cheaper verified light model improves upon the post-caching/batch rate.";
      }
    }
  } else if (assumedEasyShare === 0) {
    routingRationale = `Routing disabled for ${line.taskType} workloads to avoid compounding errors across multi-step tool calls.`;
  }

  const optimizedMonthlyCostBeforeMeterline = Math.max(
    0,
    costAfterBatch - routingSavings,
  );

  const committedCapacitySavings =
    optimizedMonthlyCostBeforeMeterline * METERLINE_COMMITTED_DISCOUNT_RATE;
  const optimizedMonthlyCostWithMeterline = Math.max(
    0,
    optimizedMonthlyCostBeforeMeterline - committedCapacitySavings,
  );

  const monthlySavingsBeforeMeterline = Math.max(
    0,
    currentMonthlyCost - optimizedMonthlyCostBeforeMeterline,
  );
  const monthlySavingsWithMeterline = Math.max(
    0,
    currentMonthlyCost - optimizedMonthlyCostWithMeterline,
  );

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
          Math.max(0, currentMonthlyCost - monthlyCost),
        ),
        tradeoffNote: buildTradeoffNote(model, currentModel, line.taskType),
        needsManualCheck: Boolean(model.needsManualCheck),
      };
    });

  const reason =
    downgradeSavings > 0
      ? `Switching from ${currentModel.name} to ${recommendedModel.name} keeps ${line.taskType} within your "${line.qualityRequirement}" tier while saving $${roundCurrency(downgradeSavings).toFixed(2)}/mo before caching, batch, and routing.`
      : `${currentModel.name} is already the lowest-cost qualifying model for ${line.taskType} at "${line.qualityRequirement}"; savings come strictly from caching, batching, routing, or committed capacity.`;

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
    levers: {
      downgrade: roundCurrency(downgradeSavings),
      caching: roundCurrency(cachingSavings),
      batch: roundCurrency(batchSavings),
      routing: roundCurrency(routingSavings),
      committedCapacity: roundCurrency(committedCapacitySavings),
    },
    routingAssumption: {
      easyShare: recommendedTier === "light" ? 0 : assumedEasyShare,
      routedModelName,
      rationale: routingRationale,
    },
    reason,
    topThreeOptions,
    isAlreadyEfficient:
      monthlySavingsWithMeterline < ALREADY_EFFICIENT_THRESHOLD_MONTHLY,
    appliedOrder: [
      "1. Baseline current model list price",
      "2. Model downgrade (cheapest qualifying tier)",
      "3. Prompt caching on recommended model's repeated prefix",
      "4. Batch pricing on async-eligible share",
      "5. Routing easy requests to a light model (if still mid/frontier)",
      "6. Meterline flat 20% committed-capacity discount",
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
  totals.levers.downgrade = roundCurrency(totals.levers.downgrade);
  totals.levers.caching = roundCurrency(totals.levers.caching);
  totals.levers.batch = roundCurrency(totals.levers.batch);
  totals.levers.routing = roundCurrency(totals.levers.routing);
  totals.levers.committedCapacity = roundCurrency(
    totals.levers.committedCapacity,
  );

  const shouldSurfaceMeterline =
    totals.monthlySavingsWithMeterline >= METERLINE_CTA_THRESHOLD_MONTHLY;
  const status: CostEngineReport["status"] =
    totals.monthlySavingsWithMeterline < ALREADY_EFFICIENT_THRESHOLD_MONTHLY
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
      "Levers are applied sequentially on the remaining monthly spend so nothing is double-counted: model downgrade runs first, prompt caching and batch discounts run only on the recommended target model, routing applies only when the target model is still mid/frontier, and Meterline's flat 20% committed-capacity discount applies last to the remaining list-price spend.",
  };
}
