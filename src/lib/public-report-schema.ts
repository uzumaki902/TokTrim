import { z } from "zod";
import { getModelPricing } from "@/lib/pricing";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/tiers";

export const MAX_PUBLIC_REPORT_LINES = 8;
export const PUBLIC_REPORT_SLUG_LENGTH = 32;
export const PUBLIC_REPORT_SLUG_PATTERN = /^[A-Za-z0-9_-]{32}$/;

const qualityTierSchema = z.enum(["frontier", "mid", "light"]);
const taskTypeSchema = z.enum(TASK_TYPES);
const qualityRequirementSchema = z.enum(QUALITY_REQUIREMENTS);
const providerIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
]);
const finiteNumberSchema = z.number().finite();
const nonNegativeNumberSchema = finiteNumberSchema.nonnegative();
const shareSchema = finiteNumberSchema.min(0).max(1);

const leverBreakdownSchema = z.object({
  downgrade: finiteNumberSchema,
  caching: finiteNumberSchema,
  batch: finiteNumberSchema,
  routing: finiteNumberSchema,
  committedCapacity: finiteNumberSchema,
});

const modelSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  providerName: z.string().min(1).max(120),
  qualityTier: qualityTierSchema,
  needsManualCheck: z.boolean(),
});

const modelOptionSchema = z.object({
  modelId: z.string().min(1).max(120),
  modelName: z.string().min(1).max(120),
  providerName: z.string().min(1).max(120),
  qualityTier: qualityTierSchema,
  monthlyCost: nonNegativeNumberSchema,
  monthlySavingsVsCurrent: finiteNumberSchema,
  tradeoffNote: z.string().max(500),
  needsManualCheck: z.boolean(),
});

const costReportLineSchema = z.object({
  lineId: z.string().min(1).max(100),
  label: z.string().trim().min(1).max(120),
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  currentModel: modelSchema,
  recommendedModel: modelSchema,
  currentMonthlyCost: nonNegativeNumberSchema,
  optimizedMonthlyCostBeforeMeterline: nonNegativeNumberSchema,
  optimizedMonthlyCostWithMeterline: nonNegativeNumberSchema,
  monthlySavingsBeforeMeterline: finiteNumberSchema,
  monthlySavingsWithMeterline: finiteNumberSchema,
  annualSavingsWithMeterline: finiteNumberSchema,
  levers: leverBreakdownSchema,
  routingAssumption: z.object({
    easyShare: shareSchema,
    routedModelName: z.string().max(120).nullable(),
    rationale: z.string().max(1_000),
  }),
  reason: z.string().max(2_000),
  topThreeOptions: z.array(modelOptionSchema).max(3),
  isAlreadyEfficient: z.boolean(),
  appliedOrder: z.array(z.string().max(200)).max(20),
});

const costReportSchema = z.object({
  lines: z.array(costReportLineSchema).min(1).max(MAX_PUBLIC_REPORT_LINES),
  totals: z.object({
    currentMonthlyCost: nonNegativeNumberSchema,
    optimizedMonthlyCostBeforeMeterline: nonNegativeNumberSchema,
    optimizedMonthlyCostWithMeterline: nonNegativeNumberSchema,
    monthlySavingsBeforeMeterline: finiteNumberSchema,
    monthlySavingsWithMeterline: finiteNumberSchema,
    annualSavingsWithMeterline: finiteNumberSchema,
    levers: leverBreakdownSchema,
  }),
  status: z.enum([
    "high-savings",
    "moderate-savings",
    "already-efficient",
    "higher-cost-required",
  ]),
  shouldSurfaceMeterline: z.boolean(),
  appliedOrderRationale: z.string().max(4_000),
});

const modelIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .refine((modelId) => Boolean(getModelPricing(modelId)), {
    message: "Choose a model from the supported pricing catalog.",
  });

const workloadLineSchema = z.object({
  id: z.string().trim().min(1).max(100),
  label: z.string().trim().min(1).max(120),
  modelId: modelIdSchema,
  requestsPerMonth: finiteNumberSchema.positive(),
  avgInputTokens: nonNegativeNumberSchema,
  avgOutputTokens: nonNegativeNumberSchema,
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  repeatedPrefixShare: shareSchema,
  batchShare: shareSchema,
  routingEasyShareOverride: shareSchema.optional(),
});

export const publicReportCreateRequestSchema = z
  .object({
    lines: z.array(workloadLineSchema).min(1).max(MAX_PUBLIC_REPORT_LINES),
  })
  .superRefine(({ lines }, context) => {
    const ids = new Set<string>();
    lines.forEach((line, index) => {
      if (ids.has(line.id)) {
        context.addIssue({
          code: "custom",
          path: ["lines", index, "id"],
          message: "Workload line IDs must be unique.",
        });
      }
      ids.add(line.id);
    });
  });

const publicWorkloadSchema = workloadLineSchema.extend({
  providerId: providerIdSchema,
});

const publicReportLineSchema = costReportLineSchema.extend({
  workload: publicWorkloadSchema,
});

export const publicReportContentSchema = costReportSchema.extend({
  lines: z
    .array(publicReportLineSchema)
    .min(1)
    .max(MAX_PUBLIC_REPORT_LINES),
});

export const publicReportSnapshotSchema = z.object({
  version: z.literal(1),
  slug: z.string().regex(PUBLIC_REPORT_SLUG_PATTERN),
  createdAt: z.string().datetime(),
  report: publicReportContentSchema,
});

export type PublicReportContent = z.infer<typeof publicReportContentSchema>;
export type PublicReportSnapshot = z.infer<typeof publicReportSnapshotSchema>;
export type PublicReportCreateRequest = z.infer<
  typeof publicReportCreateRequestSchema
>;

const reportSourceSchema = z.object({
  report: costReportSchema,
  workloadLines: z
    .array(workloadLineSchema)
    .min(1)
    .max(MAX_PUBLIC_REPORT_LINES),
});

export function serializePublicReportContent(
  source: unknown,
): PublicReportContent {
  const parsed = reportSourceSchema.parse(source);
  const workloadsById = new Map(
    parsed.workloadLines.map((line) => [line.id, line]),
  );

  if (parsed.report.lines.length !== workloadsById.size) {
    throw new Error("Report lines do not match the workload inputs.");
  }

  const lines = parsed.report.lines.map((line) => {
    const workload = workloadsById.get(line.lineId);
    const model = workload ? getModelPricing(workload.modelId) : undefined;

    if (
      !workload ||
      !model ||
      line.label !== workload.label ||
      line.taskType !== workload.taskType ||
      line.qualityRequirement !== workload.qualityRequirement ||
      line.currentModel.id !== workload.modelId
    ) {
      throw new Error("Report lines do not match the workload inputs.");
    }

    return {
      ...line,
      workload: {
        ...workload,
        providerId: model.provider,
      },
    };
  });

  return publicReportContentSchema.parse({
    ...parsed.report,
    lines,
  });
}
