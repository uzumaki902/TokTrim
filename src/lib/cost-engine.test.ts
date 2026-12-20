import assert from "node:assert/strict";
import { test } from "vitest";
import {
  calculateLineCost,
  calculateStandardMonthlyCost,
  calculateWorkloadReport,
  METERLINE_COMMITTED_DISCOUNT_RATE,
  WorkloadLineInput,
} from "./cost-engine";
import { getModelPricing } from "./pricing";
import { TaskType } from "./tiers";

interface ParsedIntakeLine {
  label: string;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement:
    | "must stay frontier"
    | "good enough is fine"
    | "cheapest that works";
  repeatedPrefixShare: number;
  batchShare: number;
}

function validateIntakePayload(
  raw: unknown,
): { ok: true; lines: ParsedIntakeLine[] } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Intake payload must be an object" };
  }
  const maybeLines = (raw as { lines?: unknown }).lines;
  if (!Array.isArray(maybeLines) || maybeLines.length === 0) {
    return {
      ok: false,
      error: "Intake payload must include at least one line",
    };
  }

  const validTasks = new Set<string>([
    "chat",
    "classification/extraction",
    "summarisation",
    "code generation",
    "RAG/Q&A",
    "agentic/multi-step",
  ]);
  const validReqs = new Set<string>([
    "must stay frontier",
    "good enough is fine",
    "cheapest that works",
  ]);

  const validated: ParsedIntakeLine[] = [];
  for (const item of maybeLines) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: "Each workload line must be an object" };
    }
    const row = item as Record<string, unknown>;
    if (typeof row.label !== "string" || row.label.trim().length === 0) {
      return { ok: false, error: "Line label is required" };
    }
    if (typeof row.modelId !== "string" || !getModelPricing(row.modelId)) {
      return {
        ok: false,
        error: `Unknown or invalid modelId: ${String(row.modelId)}`,
      };
    }
    if (
      typeof row.requestsPerMonth !== "number" ||
      !Number.isFinite(row.requestsPerMonth) ||
      row.requestsPerMonth <= 0
    ) {
      return { ok: false, error: "requestsPerMonth must be a positive number" };
    }
    if (
      typeof row.avgInputTokens !== "number" ||
      !Number.isFinite(row.avgInputTokens) ||
      row.avgInputTokens < 0
    ) {
      return { ok: false, error: "avgInputTokens must be non-negative" };
    }
    if (
      typeof row.avgOutputTokens !== "number" ||
      !Number.isFinite(row.avgOutputTokens) ||
      row.avgOutputTokens < 0
    ) {
      return { ok: false, error: "avgOutputTokens must be non-negative" };
    }
    if (typeof row.taskType !== "string" || !validTasks.has(row.taskType)) {
      return { ok: false, error: `Invalid taskType: ${String(row.taskType)}` };
    }
    if (
      typeof row.qualityRequirement !== "string" ||
      !validReqs.has(row.qualityRequirement)
    ) {
      return {
        ok: false,
        error: `Invalid qualityRequirement: ${String(row.qualityRequirement)}`,
      };
    }

    const prefixShare =
      typeof row.repeatedPrefixShare === "number" &&
      Number.isFinite(row.repeatedPrefixShare)
        ? Math.max(0, Math.min(1, row.repeatedPrefixShare))
        : 0;
    const batchShare =
      typeof row.batchShare === "number" && Number.isFinite(row.batchShare)
        ? Math.max(0, Math.min(1, row.batchShare))
        : 0;

    validated.push({
      label: row.label.trim(),
      modelId: row.modelId,
      requestsPerMonth: row.requestsPerMonth,
      avgInputTokens: row.avgInputTokens,
      avgOutputTokens: row.avgOutputTokens,
      taskType: row.taskType as TaskType,
      qualityRequirement:
        row.qualityRequirement as ParsedIntakeLine["qualityRequirement"],
      repeatedPrefixShare: prefixShare,
      batchShare,
    });
  }

  return { ok: true, lines: validated };
}

test("1. calculates baseline current monthly spend accurately from per-1M rates", () => {
  const sonnet = getModelPricing("claude-sonnet-5.5");
  assert.ok(sonnet, "Expected claude-sonnet-5.5 pricing entry");

  // 200,000 requests * 2,000 input tokens = 400M input tokens -> 400 * $2.00 = $800
  // 200,000 requests * 500 output tokens = 100M output tokens -> 100 * $10.00 = $1,000
  // Total = $1,800.00
  const cost = calculateStandardMonthlyCost(sonnet, 200_000, 2_000, 500);
  assert.equal(cost, 1800);
});

test("2. downgrades to cheapest qualifying model respecting quality requirement", () => {
  const line: WorkloadLineInput = {
    id: "extract-1",
    label: "Invoice extraction",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "classification/extraction",
    qualityRequirement: "cheapest that works",
    repeatedPrefixShare: 0,
    batchShare: 0,
  };

  const result = calculateLineCost(line);
  // Baseline GPT-6.3 Astra: (200M * $8) + (50M * $40) = $1,600 + $2,000 = $3,600
  assert.equal(result.currentMonthlyCost, 3600);
  assert.ok(result.levers.downgrade > 0, "Expected positive downgrade savings");
  assert.ok(
    result.optimizedMonthlyCostBeforeMeterline < result.currentMonthlyCost,
    "Expected lower cost after downgrade",
  );
});

test("3. keeps the cheapest frontier model when frontier is required", () => {
  const line: WorkloadLineInput = {
    id: "frontier-1",
    label: "Complex architecture reasoning",
    modelId: "openai/gpt-oss-120b",
    requestsPerMonth: 50_000,
    avgInputTokens: 4_000,
    avgOutputTokens: 1_000,
    taskType: "agentic/multi-step",
    qualityRequirement: "must stay frontier",
    repeatedPrefixShare: 0,
    batchShare: 1,
  };

  const result = calculateLineCost(line);
  assert.equal(result.recommendedModel.id, "openai/gpt-oss-120b");
  assert.equal(result.levers.downgrade, 0);
  assert.equal(result.levers.batch, 0);
});

test("4. computes prompt caching savings from repeated prefix share and verified cache rate", () => {
  const line: WorkloadLineInput = {
    id: "cache-1",
    label: "Cached system prompt assistant",
    modelId: "openai/gpt-oss-120b",
    requestsPerMonth: 250_000,
    avgInputTokens: 4_000, // 1,000M input tokens total
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "must stay frontier",
    repeatedPrefixShare: 0.75, // 750M cached input tokens
    batchShare: 0,
  };

  const result = calculateLineCost(line);
  // Groq GPT-OSS 120B: one $0.33 write + nine $0.17 reads averages $0.186.
  // 750M repeated tokens * ($0.33 - $0.186) = $108.00.
  assert.equal(result.recommendedModel.id, "openai/gpt-oss-120b");
  assert.equal(result.levers.caching, 108);
});

test("5. computes batch pricing savings on async-eligible share", () => {
  const line: WorkloadLineInput = {
    id: "batch-1",
    label: "Batch classification job",
    modelId: "gpt-6-luna",
    requestsPerMonth: 100_000,
    avgInputTokens: 1_000, // 100M input -> $10
    avgOutputTokens: 1_000, // 100M output -> $50; baseline = $60
    taskType: "classification/extraction",
    qualityRequirement: "cheapest that works",
    repeatedPrefixShare: 0,
    batchShare: 0.5, // 50% of $60 = $30 batch-eligible * 0.5 discount = $15.00
  };

  const result = calculateLineCost(line);
  assert.equal(result.recommendedModel.id, "ministral-3-3b");
  assert.equal(result.levers.batch, 5);
});

test("6. calculates routing savings for easy request share without routing multi-step agents", () => {
  const chatLine: WorkloadLineInput = {
    id: "route-chat",
    label: "Support chat",
    modelId: "claude-sonnet-5.5",
    requestsPerMonth: 500_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixShare: 0.5,
    batchShare: 0.4,
    routingEasyShareOverride: 0.3,
  };

  const agentLine: WorkloadLineInput = {
    id: "route-agent",
    label: "Multi-step agent",
    modelId: "claude-sonnet-5.5",
    requestsPerMonth: 500_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 300,
    taskType: "agentic/multi-step",
    qualityRequirement: "must stay frontier",
    repeatedPrefixShare: 0,
    batchShare: 0,
  };

  const chatResult = calculateLineCost(chatLine);
  const agentResult = calculateLineCost(agentLine);

  assert.equal(chatResult.levers.routing, 22.2);
  assert.equal(chatResult.optimizedMonthlyCostBeforeMeterline, 95.44);
  assert.equal(chatResult.routingAssumption.easyShare, 0.3);
  assert.equal(chatResult.recommendedModel.id, "openai/gpt-oss-20b");
  assert.equal(chatResult.routingAssumption.routedModelName, "Ministral 3 (3B)");
  assert.match(chatResult.routingAssumption.rationale, /30% of easy chat requests/);
  assert.equal(chatResult.levers.caching, 18.68);
  assert.equal(chatResult.levers.batch, 2.68);
  const chatLeverSavings = Object.values(chatResult.levers).reduce(
    (total, savings) => total + savings,
    0,
  );
  assert.equal(
    Math.round(chatLeverSavings * 100) / 100,
    chatResult.monthlySavingsWithMeterline,
  );
  assert.equal(
    agentResult.levers.routing,
    0,
    "Expected zero routing savings for agentic/multi-step",
  );
  assert.equal(
    agentResult.routingAssumption.easyShare,
    0,
    "Frontier-locked workloads must not route requests to a light model",
  );
});

test("7. applies Meterline 20% committed-capacity discount last and prevents double-counting levers", () => {
  const line: WorkloadLineInput = {
    id: "no-double-count",
    label: "High-volume extraction",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 500_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "classification/extraction",
    qualityRequirement: "cheapest that works",
    repeatedPrefixShare: 0.6,
    batchShare: 0.4,
  };

  const result = calculateLineCost(line);
  const sumOfLevers =
    result.levers.downgrade +
    result.levers.caching +
    result.levers.batch +
    result.levers.routing +
    result.levers.committedCapacity;

  // Total savings must equal baseline minus final Meterline cost, never exceed baseline
  assert.equal(
    Math.round(sumOfLevers * 100) / 100,
    result.monthlySavingsWithMeterline,
  );
  assert.ok(
    result.monthlySavingsWithMeterline <= result.currentMonthlyCost,
    "Total savings can never exceed current monthly spend",
  );

  // When downgraded to a light model, routing is skipped so routing does not double-count
  if (result.recommendedModel.qualityTier === "light") {
    assert.equal(result.levers.routing, 0);
  }

  // Meterline discount equals 20% of spend remaining before Meterline
  const expectedMeterline =
    Math.round(
      result.optimizedMonthlyCostBeforeMeterline *
        METERLINE_COMMITTED_DISCOUNT_RATE *
        100,
    ) / 100;
  assert.equal(result.levers.committedCapacity, expectedMeterline);
});

test("8. does not charge cache savings for the model replaced by a downgrade", () => {
  const result = calculateLineCost({
    id: "cache-after-downgrade",
    label: "Repeated extraction prompt",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 1_000_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 0,
    taskType: "classification/extraction",
    qualityRequirement: "cheapest that works",
    repeatedPrefixShare: 0.5,
    batchShare: 0,
    routingEasyShareOverride: 0,
  });

  assert.equal(result.recommendedModel.id, "ministral-3-3b");
  assert.equal(result.currentMonthlyCost, 8_000);
  assert.equal(result.levers.downgrade, 7_900);
  // Target write/read rates are $0.10/$0.01; 10 uses average $0.019.
  // Only 500M target-model prefix tokens receive the cache calculation.
  assert.equal(result.levers.caching, 40.5);
  assert.equal(
    Math.round(
      (result.levers.downgrade +
        result.levers.caching +
        result.levers.batch +
        result.levers.routing +
        result.levers.committedCapacity) *
        100,
    ) / 100,
    result.monthlySavingsWithMeterline,
  );
});

test("9. selects a qualifying model even when meeting the quality floor raises cost", () => {
  const result = calculateLineCost({
    id: "frontier-upgrade",
    label: "Frontier-required workload",
    modelId: "gpt-6-luna",
    requestsPerMonth: 1_000_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 1_000,
    taskType: "chat",
    qualityRequirement: "must stay frontier",
    repeatedPrefixShare: 0,
    batchShare: 0,
  });

  assert.equal(result.recommendedModel.qualityTier, "frontier");
  assert.equal(result.recommendedModel.id, "openai/gpt-oss-120b");
  assert.equal(result.levers.downgrade, -440);
  assert.equal(result.monthlySavingsWithMeterline, -232);
  assert.equal(
    calculateWorkloadReport([
      {
        id: "frontier-upgrade",
        label: "Frontier-required workload",
        modelId: "gpt-6-luna",
        requestsPerMonth: 1_000_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 1_000,
        taskType: "chat",
        qualityRequirement: "must stay frontier",
        repeatedPrefixShare: 0,
        batchShare: 0,
      },
    ]).status,
    "higher-cost-required",
  );
});

test("10. accepts valid structured workload intake payload", () => {
  const validPayload = {
    lines: [
      {
        label: "Support bot",
        modelId: "claude-sonnet-5.5",
        requestsPerMonth: 40_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 350,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0.5,
        batchShare: 0,
      },
    ],
  };

  const parsed = validateIntakePayload(validPayload);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.lines.length, 1);
    assert.equal(parsed.lines[0].label, "Support bot");
  }
});

test("11. rejects malformed LLM intake output with unknown model or invalid counts", () => {
  const invalidPayload = {
    lines: [
      {
        label: "Broken line",
        modelId: "non-existent-model-xyz",
        requestsPerMonth: -10,
        avgInputTokens: 500,
        avgOutputTokens: 100,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
      },
    ],
  };

  const parsed = validateIntakePayload(invalidPayload);
  assert.equal(parsed.ok, false);

  const report = calculateWorkloadReport([
    {
      id: "fallback-check",
      label: "Manual fallback line",
      modelId: "claude-haiku-5.5",
      requestsPerMonth: 10_000,
      avgInputTokens: 500,
      avgOutputTokens: 200,
      taskType: "chat",
      qualityRequirement: "cheapest that works",
      repeatedPrefixShare: 0,
      batchShare: 0,
    },
  ]);
  assert.equal(report.lines.length, 1);
});
