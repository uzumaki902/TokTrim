import type { WorkloadLineInput } from "./cost-engine";
import {
  MODEL_PRICING,
  PROVIDERS,
  type ModelPricing,
  type ProviderId,
  getModelPricing,
} from "./pricing";
import {
  QUALITY_REQUIREMENTS,
  type QualityRequirement,
  TASK_TYPES,
  type TaskType,
} from "./tiers";

export const STORAGE_KEY = "toktrim_workload_v1";
export const URL_PARAM = "w";
export const MAX_URL_PARAM_LENGTH = 2048;
export const WORKLOAD_SCHEMA_VERSION = 1;

export const INFERABLE_WORKLOAD_FIELDS = [
  "label",
  "providerId",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchShare",
] as const;

export type InferredWorkloadField =
  (typeof INFERABLE_WORKLOAD_FIELDS)[number];

const MAX_LABEL_LENGTH = 120;
const MAX_ID_LENGTH = 100;
const MAX_NUMERIC_INPUT = Number.MAX_SAFE_INTEGER;
const DEFAULT_LABEL = "Untitled workload";
const DEFAULT_REQUESTS_PER_MONTH = 40_000;
const DEFAULT_AVG_INPUT_TOKENS = 1_500;
const DEFAULT_AVG_OUTPUT_TOKENS = 400;
const DEFAULT_TASK_TYPE: TaskType = "chat";
const DEFAULT_QUALITY_REQUIREMENT: QualityRequirement = "good enough is fine";
const DEFAULT_PROVIDER_ID: ProviderId = "anthropic";

export interface WorkloadFormLine {
  id: string;
  label: string;
  providerId: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that are a repeated prefix (0 to 1). */
  repeatedPrefixShare: number;
  /** Share of requests that can use async batch pricing (0 to 1). */
  batchShare: number;
  inferredFields?: InferredWorkloadField[];
}

export type NumericWorkloadField =
  | "requestsPerMonth"
  | "avgInputTokens"
  | "avgOutputTokens";

export interface NumericInputResult {
  value: number | null;
  error: string | null;
  notice: string | null;
}

export interface SharePercentResult {
  value: number;
  notice: string | null;
}

export const SEED_WORKLOAD_LINES: WorkloadFormLine[] = [
  {
    id: "seed-support-chat",
    label: "Customer support chat",
    providerId: "anthropic",
    modelId: "claude-sonnet-5.5",
    requestsPerMonth: 40_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixShare: 0.65,
    batchShare: 0,
  },
  {
    id: "seed-nightly-triage",
    label: "Nightly ticket classification",
    providerId: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 200_000,
    avgInputTokens: 800,
    avgOutputTokens: 150,
    taskType: "classification/extraction",
    qualityRequirement: "cheapest that works",
    repeatedPrefixShare: 0.25,
    batchShare: 1,
  },
];

/**
 * Creates a fresh copy of the deterministic Day-1 seed workload lines.
 */
export function createSeedWorkload(): WorkloadFormLine[] {
  return SEED_WORKLOAD_LINES.map((line) => ({ ...line }));
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidProviderId(value: unknown): value is ProviderId {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(PROVIDERS, value)
  );
}

function isValidTaskType(value: unknown): value is TaskType {
  return (
    typeof value === "string" &&
    (TASK_TYPES as readonly string[]).includes(value)
  );
}

function isValidQualityRequirement(
  value: unknown,
): value is QualityRequirement {
  return (
    typeof value === "string" &&
    (QUALITY_REQUIREMENTS as readonly string[]).includes(value)
  );
}

function sanitizeInferredFields(
  value: unknown,
): InferredWorkloadField[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const fields = Array.from(
    new Set(
      value.filter(
        (field): field is InferredWorkloadField =>
          typeof field === "string" &&
          (INFERABLE_WORKLOAD_FIELDS as readonly string[]).includes(field),
      ),
    ),
  );
  return fields.length > 0 ? fields : undefined;
}

function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length === 0) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/**
 * Validates and normalizes a numeric form value without substituting a stale
 * workload value when the displayed draft is invalid.
 */
export function normalizeNumericInput(
  value: unknown,
  field: NumericWorkloadField,
): NumericInputResult {
  const parsed = parseFiniteNumber(value);
  const isRequestCount = field === "requestsPerMonth";

  if (parsed === null) {
    return {
      value: null,
      error: "Enter a valid number.",
      notice: null,
    };
  }
  if (isRequestCount ? parsed <= 0 : parsed < 0) {
    return {
      value: null,
      error: isRequestCount
        ? "Enter a number greater than 0."
        : "Enter 0 or a positive number.",
      notice: null,
    };
  }

  let normalized = Math.round(parsed);
  let notice: string | null = null;

  if (normalized > MAX_NUMERIC_INPUT) {
    normalized = MAX_NUMERIC_INPUT;
    notice = "Value capped at the maximum supported number.";
  } else if (isRequestCount && normalized < 1) {
    normalized = 1;
    notice = "Rounded up to the minimum of 1 request.";
  } else if (parsed !== normalized) {
    notice = `Rounded to a whole ${isRequestCount ? "request" : "token"} count.`;
  }

  return { value: normalized, error: null, notice };
}

/**
 * Rounds percentage drafts to whole percentages and explains any clamping.
 */
export function normalizeSharePercent(value: unknown): SharePercentResult {
  const parsed = parseFiniteNumber(value);
  if (parsed === null) {
    return { value: 0, notice: "Invalid percentage reset to 0%." };
  }

  const rounded = Math.round(parsed);
  const normalized = Math.max(0, Math.min(100, rounded));
  if (normalized !== rounded) {
    return {
      value: normalized,
      notice: `Share limited to ${normalized}%.`,
    };
  }
  if (parsed !== normalized) {
    return { value: normalized, notice: `Rounded to ${normalized}%.` };
  }
  return { value: normalized, notice: null };
}

function sanitizePositiveInt(value: unknown, fallback: number): number {
  const parsed = parseFiniteNumber(value);
  if (parsed === null || parsed <= 0) return fallback;
  const rounded = Math.round(parsed);
  if (!Number.isFinite(rounded) || rounded <= 0) return fallback;
  return Math.min(Number.MAX_SAFE_INTEGER, rounded);
}

function sanitizeNonNegativeInt(value: unknown, fallback: number): number {
  const parsed = parseFiniteNumber(value);
  if (parsed === null || parsed < 0) return fallback;
  const rounded = Math.round(parsed);
  if (!Number.isFinite(rounded) || rounded < 0) return fallback;
  return Math.min(Number.MAX_SAFE_INTEGER, rounded === 0 ? 0 : rounded);
}

function sanitizeShare01(value: unknown): number {
  const parsed = parseFiniteNumber(value);
  if (parsed === null) return 0;
  const clamped = Math.max(0, Math.min(1, parsed));
  return clamped === 0 ? 0 : clamped;
}

function sanitizeId(value: unknown, fallbackId?: string): string {
  if (typeof value === "string") {
    const trimmed = value.trim().slice(0, MAX_ID_LENGTH).trim();
    if (trimmed.length > 0) return trimmed;
  }
  if (typeof fallbackId === "string") {
    const trimmedFallback = fallbackId.trim().slice(0, MAX_ID_LENGTH).trim();
    if (trimmedFallback.length > 0) return trimmedFallback;
  }
  return "line-1";
}

function sanitizeLabel(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_LABEL;
  const trimmed = value.trim().slice(0, MAX_LABEL_LENGTH).trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_LABEL;
}

/**
 * Returns all catalog models belonging to the given provider.
 */
export function getModelsForProvider(providerId: ProviderId): ModelPricing[] {
  return MODEL_PRICING.filter((model) => model.provider === providerId);
}

/**
 * Returns the first valid model ID for a provider, falling back to the primary
 * seed line's model ID if a provider has no catalog models.
 */
export function getDefaultModelForProvider(providerId: ProviderId): string {
  const models = getModelsForProvider(providerId);
  return models[0]?.id ?? SEED_WORKLOAD_LINES[0].modelId;
}

/**
 * Ensures the selected model ID belongs to `providerId`, cascading to the
 * provider's default model ID when mismatched or unknown.
 */
export function resolveModelForProvider(
  providerId: ProviderId,
  modelId: unknown,
): string {
  if (typeof modelId === "string") {
    const matched = getModelPricing(modelId);
    if (matched && matched.provider === providerId) {
      return matched.id;
    }
  }
  return getDefaultModelForProvider(providerId);
}

/**
 * Validates and clamps an unknown workload line object into a safe,
 * deterministic `WorkloadFormLine`.
 */
export function sanitizeWorkloadLine(
  raw: unknown,
  fallbackId?: string,
): WorkloadFormLine {
  const row = isPlainRecord(raw) ? raw : {};

  let providerId: ProviderId;
  let modelId: string;

  if (isValidProviderId(row.providerId)) {
    providerId = row.providerId;
    modelId = resolveModelForProvider(providerId, row.modelId);
  } else if (typeof row.modelId === "string") {
    const matched = getModelPricing(row.modelId);
    if (matched) {
      providerId = matched.provider;
      modelId = matched.id;
    } else {
      providerId = DEFAULT_PROVIDER_ID;
      modelId = getDefaultModelForProvider(providerId);
    }
  } else {
    providerId = DEFAULT_PROVIDER_ID;
    modelId = getDefaultModelForProvider(providerId);
  }

  const inferredFields = sanitizeInferredFields(row.inferredFields);

  return {
    id: sanitizeId(row.id, fallbackId),
    label: sanitizeLabel(row.label),
    providerId,
    modelId,
    requestsPerMonth: sanitizePositiveInt(
      row.requestsPerMonth,
      DEFAULT_REQUESTS_PER_MONTH,
    ),
    avgInputTokens: sanitizeNonNegativeInt(
      row.avgInputTokens,
      DEFAULT_AVG_INPUT_TOKENS,
    ),
    avgOutputTokens: sanitizeNonNegativeInt(
      row.avgOutputTokens,
      DEFAULT_AVG_OUTPUT_TOKENS,
    ),
    taskType: isValidTaskType(row.taskType) ? row.taskType : DEFAULT_TASK_TYPE,
    qualityRequirement: isValidQualityRequirement(row.qualityRequirement)
      ? row.qualityRequirement
      : DEFAULT_QUALITY_REQUIREMENT,
    repeatedPrefixShare: sanitizeShare01(row.repeatedPrefixShare),
    batchShare: sanitizeShare01(row.batchShare),
    ...(inferredFields ? { inferredFields } : {}),
  };
}

interface CompactEncodedLine {
  id: string;
  l: string;
  p: ProviderId;
  m: string;
  r: number;
  i: number;
  o: number;
  t: TaskType;
  q: QualityRequirement;
  c: number;
  b: number;
  f?: InferredWorkloadField[];
}

function toCompactEncodedLine(line: WorkloadFormLine): CompactEncodedLine {
  return {
    id: line.id,
    l: line.label,
    p: line.providerId,
    m: line.modelId,
    r: line.requestsPerMonth,
    i: line.avgInputTokens,
    o: line.avgOutputTokens,
    t: line.taskType,
    q: line.qualityRequirement,
    c: line.repeatedPrefixShare,
    b: line.batchShare,
    f: line.inferredFields,
  };
}

function expandDecodedRecord(
  record: Record<string, unknown>,
): Record<string, unknown> {
  if ("modelId" in record || "providerId" in record || "label" in record) {
    return record;
  }
  return {
    id: record.id,
    label: record.l,
    providerId: record.p,
    modelId: record.m,
    requestsPerMonth: record.r,
    avgInputTokens: record.i,
    avgOutputTokens: record.o,
    taskType: record.t,
    qualityRequirement: record.q,
    repeatedPrefixShare: record.c,
    batchShare: record.b,
    inferredFields: record.f,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(encoded: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(encoded) || encoded.length % 4 === 1) {
    return null;
  }
  const padLength = (4 - (encoded.length % 4)) % 4;
  const base64 =
    encoded.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLength);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let idx = 0; idx < binary.length; idx += 1) {
    bytes[idx] = binary.charCodeAt(idx);
  }
  return bytes;
}

function sanitizeLineArray(parsed: unknown): WorkloadFormLine[] | null {
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return null;
  }
  const sanitized: WorkloadFormLine[] = [];
  for (let idx = 0; idx < parsed.length; idx += 1) {
    const item = parsed[idx];
    if (!isPlainRecord(item)) {
      return null;
    }
    const hasFullShape =
      "modelId" in item &&
      "providerId" in item &&
      "requestsPerMonth" in item &&
      "avgInputTokens" in item &&
      "avgOutputTokens" in item;
    const hasCompactShape =
      "m" in item &&
      "p" in item &&
      "r" in item &&
      "i" in item &&
      "o" in item;
    if (!hasFullShape && !hasCompactShape) {
      return null;
    }
    sanitized.push(
      sanitizeWorkloadLine(expandDecodedRecord(item), `line-${idx + 1}`),
    );
  }
  return sanitized;
}

function getCompatiblePayload(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (!isPlainRecord(parsed) || !("lines" in parsed)) {
    return null;
  }

  if ("version" in parsed) {
    if (
      typeof parsed.version !== "number" ||
      !Number.isInteger(parsed.version) ||
      parsed.version < 0 ||
      parsed.version > WORKLOAD_SCHEMA_VERSION
    ) {
      return null;
    }
  }

  return Array.isArray(parsed.lines) ? parsed.lines : null;
}

/**
 * Serializes versioned workload lines to a UTF-8 JSON base64url query parameter string.
 * Returns `null` when `lines` is empty, encoding fails, or the result exceeds
 * `MAX_URL_PARAM_LENGTH` (2048 characters).
 */
export function encodeWorkloadToParam(
  lines: readonly WorkloadFormLine[],
): string | null {
  if (lines.length === 0) return null;

  try {
    const payload = lines.map((line, idx) =>
      toCompactEncodedLine(sanitizeWorkloadLine(line, `line-${idx + 1}`)),
    );
    const json = JSON.stringify({
      version: WORKLOAD_SCHEMA_VERSION,
      lines: payload,
    });
    const utf8 = new TextEncoder().encode(json);
    const encoded = bytesToBase64Url(utf8);
    if (encoded.length > MAX_URL_PARAM_LENGTH) {
      return null;
    }
    return encoded;
  } catch {
    return null;
  }
}

/**
 * Decodes versioned or compatible legacy URL payloads into sanitized
 * `WorkloadFormLine[]`, returning `null` for malformed or unsupported inputs.
 */
export function decodeWorkloadFromParam(
  raw: string | null | undefined,
): WorkloadFormLine[] | null {
  if (typeof raw !== "string" || raw.length === 0) {
    return null;
  }

  try {
    const bytes = base64UrlToBytes(raw);
    if (!bytes) return null;
    const json = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const parsed: unknown = JSON.parse(json);
    return sanitizeLineArray(getCompatiblePayload(parsed));
  } catch {
    return null;
  }
}

/**
 * Safely reads and validates persisted workload lines from `window.localStorage`,
 * returning `null` during SSR, when unavailable/blocked, or when data is corrupt.
 */
export function readStoredWorkload(): WorkloadFormLine[] | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return sanitizeLineArray(getCompatiblePayload(parsed));
  } catch {
    return null;
  }
}

/**
 * Safely persists sanitized workload lines to `window.localStorage`, ignoring
 * SSR environments and storage quota/privacy-mode errors.
 */
export function writeStoredWorkload(lines: readonly WorkloadFormLine[]): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    const sanitized = lines.map((line, idx) =>
      sanitizeWorkloadLine(line, `line-${idx + 1}`),
    );
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: WORKLOAD_SCHEMA_VERSION, lines: sanitized }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks whether localStorage can be accessed by this browser context.
 */
export function isWorkloadStorageAvailable(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    window.localStorage.getItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Converts client form lines into `WorkloadLineInput[]` for `calculateWorkloadReport`.
 */
export function toEngineWorkloadLines(
  lines: readonly WorkloadFormLine[],
): WorkloadLineInput[] {
  return lines.map((line, idx) => {
    const clean = sanitizeWorkloadLine(line, `line-${idx + 1}`);
    return {
      id: clean.id,
      label: clean.label,
      modelId: clean.modelId,
      requestsPerMonth: clean.requestsPerMonth,
      avgInputTokens: clean.avgInputTokens,
      avgOutputTokens: clean.avgOutputTokens,
      taskType: clean.taskType,
      qualityRequirement: clean.qualityRequirement,
      repeatedPrefixShare: clean.repeatedPrefixShare,
      batchShare: clean.batchShare,
    };
  });
}
