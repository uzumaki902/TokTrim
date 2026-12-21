import { z } from "zod";
import { PROVIDERS, type ProviderId } from "@/lib/pricing";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type QualityRequirement,
  type TaskType,
} from "@/lib/tiers";
import {
  INFERABLE_WORKLOAD_FIELDS,
  type InferredWorkloadField,
  type WorkloadFormLine,
  resolveModelForProvider,
  sanitizeWorkloadLine,
} from "@/lib/workload-form";

// 1. Hard request & output guardrails
export const MAX_INTAKE_TEXT_LENGTH = 2000;
export const MIN_INTAKE_LINES = 1;
export const MAX_INTAKE_LINES = 8;

const PROVIDER_IDS = Object.keys(PROVIDERS) as [ProviderId, ...ProviderId[]];

export const INFERABLE_FIELDS = INFERABLE_WORKLOAD_FIELDS;

export type InferableField = InferredWorkloadField;

// 2. Request validation (used by POST /api/intake)
export const intakeRequestSchema = z.object({
  text: z
    .string({ message: "Workload description must be a string." })
    .trim()
    .min(1, "Please describe your workload before parsing.")
    .max(
      MAX_INTAKE_TEXT_LENGTH,
      `Description must be ${MAX_INTAKE_TEXT_LENGTH} characters or fewer.`,
    ),
});

export type IntakeRequest = z.infer<typeof intakeRequestSchema>;

// 3. Raw LLM output schema
export const rawIntakeLineSchema = z.object({
  label: z.string().trim().min(1).max(120),
  providerId: z.enum(PROVIDER_IDS),
  modelId: z.string().trim().min(1).max(120),
  requestsPerMonth: z.number().finite().positive(),
  avgInputTokens: z.number().finite().nonnegative(),
  avgOutputTokens: z.number().finite().nonnegative(),
  taskType: z.enum(TASK_TYPES as unknown as [TaskType, ...TaskType[]]),
  qualityRequirement: z.enum(
    QUALITY_REQUIREMENTS as unknown as [
      QualityRequirement,
      ...QualityRequirement[],
    ],
  ),
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  batchShare: z.number().finite().min(0).max(1),
  inferredFields: z
    .array(z.enum(INFERABLE_FIELDS))
    .nullish()
    .transform((fields) => fields ?? []),
});

export const rawIntakeResponseSchema = z.object({
  lines: z
    .array(rawIntakeLineSchema)
    .min(MIN_INTAKE_LINES)
    .max(MAX_INTAKE_LINES),
});

export interface ParsedIntakeLine extends WorkloadFormLine {
  inferredFields: InferableField[];
}

export type IntakeValidationResult =
  | { ok: true; lines: ParsedIntakeLine[] }
  | { ok: false; error: string };

// 4. Safe JSON parsing + sanitization against your catalog
export function parseAndValidateIntakeOutput(
  rawText: string,
): IntakeValidationResult {
  let json: unknown;
  const trimmedText = rawText.trim();
  const fencedJson = trimmedText.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  try {
    json = JSON.parse(fencedJson?.[1] ?? trimmedText);
  } catch {
    return { ok: false, error: "LLM returned invalid JSON." };
  }

  const parsed = rawIntakeResponseSchema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      error: "LLM output failed schema validation.",
    };
  }

  const sanitizedLines: ParsedIntakeLine[] = parsed.data.lines.map(
    (rawLine, index) => {
      const resolvedModelId = resolveModelForProvider(
        rawLine.providerId,
        rawLine.modelId,
      );

      const cleanLine = sanitizeWorkloadLine(
        {
          id: `intake-${Date.now().toString(36)}-${index}`,
          label: rawLine.label,
          providerId: rawLine.providerId,
          modelId: resolvedModelId ?? rawLine.modelId,
          requestsPerMonth: rawLine.requestsPerMonth,
          avgInputTokens: rawLine.avgInputTokens,
          avgOutputTokens: rawLine.avgOutputTokens,
          taskType: rawLine.taskType,
          qualityRequirement: rawLine.qualityRequirement,
          repeatedPrefixShare: rawLine.repeatedPrefixShare,
          batchShare: rawLine.batchShare,
        },
        `intake-${index + 1}`,
      );

      // Deduplicate inferred field flags
      const inferredFields = Array.from(new Set(rawLine.inferredFields));

      return {
        ...cleanLine,
        inferredFields,
      };
    },
  );

  return { ok: true, lines: sanitizedLines };
}
