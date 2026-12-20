import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateWorkloadReport } from "./cost-engine";
import { PROVIDERS, type ProviderId } from "./pricing";
import {
  MAX_URL_PARAM_LENGTH,
  SEED_WORKLOAD_LINES,
  STORAGE_KEY,
  URL_PARAM,
  WORKLOAD_SCHEMA_VERSION,
  createSeedWorkload,
  decodeWorkloadFromParam,
  encodeWorkloadToParam,
  getDefaultModelForProvider,
  getModelsForProvider,
  isWorkloadStorageAvailable,
  normalizeNumericInput,
  normalizeSharePercent,
  readStoredWorkload,
  resolveModelForProvider,
  sanitizeWorkloadLine,
  toEngineWorkloadLines,
  writeStoredWorkload,
  type WorkloadFormLine,
} from "./workload-form";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("workload-form", () => {
  it("exports expected storage and URL constants and deterministic seed lines", () => {
    expect(STORAGE_KEY).toBe("toktrim_workload_v1");
    expect(URL_PARAM).toBe("w");
    expect(MAX_URL_PARAM_LENGTH).toBe(2048);
    expect(WORKLOAD_SCHEMA_VERSION).toBe(1);

    expect(SEED_WORKLOAD_LINES).toHaveLength(2);
    expect(SEED_WORKLOAD_LINES[0].batchShare).toBe(0);
    expect(SEED_WORKLOAD_LINES[1].batchShare).toBe(1);

    const cloned = createSeedWorkload();
    expect(cloned).toEqual(SEED_WORKLOAD_LINES);
    expect(cloned).not.toBe(SEED_WORKLOAD_LINES);
    expect(cloned[0]).not.toBe(SEED_WORKLOAD_LINES[0]);
  });

  it("cascades models across all 6 providers and fixes stale modelId values", () => {
    const providerIds = Object.keys(PROVIDERS) as ProviderId[];
    expect(providerIds).toHaveLength(6);

    for (const providerId of providerIds) {
      const models = getModelsForProvider(providerId);
      expect(models.length).toBeGreaterThan(0);
      expect(models.every((m) => m.provider === providerId)).toBe(true);
      expect(getDefaultModelForProvider(providerId)).toBe(models[0].id);
    }

    // Mismatched provider/model cascades to the provider's first model
    expect(resolveModelForProvider("google", "claude-sonnet-5.5")).toBe(
      "gemini-4-carbon",
    );
    expect(resolveModelForProvider("openai", "gpt-6-luna")).toBe("gpt-6-luna");

    const sanitizedStale = sanitizeWorkloadLine({
      id: "line-stale",
      label: "Switched provider",
      providerId: "deepseek",
      modelId: "gpt-6.3-astra",
    });
    expect(sanitizedStale.providerId).toBe("deepseek");
    expect(sanitizedStale.modelId).toBe("deepseek-v4-pro");

    // Unknown provider with valid modelId infers the model's provider
    const inferredProvider = sanitizeWorkloadLine({
      providerId: "unknown-provider",
      modelId: "mistral-large-4",
    });
    expect(inferredProvider.providerId).toBe("mistral");
    expect(inferredProvider.modelId).toBe("mistral-large-4");
  });

  it("sanitizes and clamps numeric bounds, strings, and enum fields", () => {
    const clamped = sanitizeWorkloadLine(
      {
        id: "   ",
        label: "   ",
        providerId: "openai",
        modelId: "gpt-6-luna",
        requestsPerMonth: -50,
        avgInputTokens: -10,
        avgOutputTokens: "0",
        taskType: "invalid-task",
        qualityRequirement: "invalid-quality",
        repeatedPrefixShare: 1.75,
        batchShare: Number.NaN,
      },
      "fallback-id",
    );

    expect(clamped).toEqual({
      id: "fallback-id",
      label: "Untitled workload",
      providerId: "openai",
      modelId: "gpt-6-luna",
      requestsPerMonth: 40_000,
      avgInputTokens: 1_500,
      avgOutputTokens: 0,
      taskType: "chat",
      qualityRequirement: "good enough is fine",
      repeatedPrefixShare: 1,
      batchShare: 0,
    });

    const parsedStrings = sanitizeWorkloadLine({
      id: "str-1",
      label: "  Valid line  ",
      providerId: "anthropic",
      modelId: "claude-haiku-5.5",
      requestsPerMonth: "12500.6",
      avgInputTokens: "900.2",
      avgOutputTokens: Number.POSITIVE_INFINITY,
      taskType: "code generation",
      qualityRequirement: "must stay frontier",
      repeatedPrefixShare: "-0.4",
      batchShare: "0.35",
    });

    expect(parsedStrings.requestsPerMonth).toBe(12501);
    expect(parsedStrings.avgInputTokens).toBe(900);
    expect(parsedStrings.avgOutputTokens).toBe(400);
    expect(parsedStrings.repeatedPrefixShare).toBe(0);
    expect(parsedStrings.batchShare).toBe(0.35);
    expect(parsedStrings.taskType).toBe("code generation");
    expect(parsedStrings.qualityRequirement).toBe("must stay frontier");
  });

  it("validates numeric drafts without accepting stale values and explains normalization", () => {
    expect(normalizeNumericInput("", "requestsPerMonth")).toEqual({
      value: null,
      error: "Enter a valid number.",
      notice: null,
    });
    expect(normalizeNumericInput("NaN", "avgInputTokens").error).toBe(
      "Enter a valid number.",
    );
    expect(normalizeNumericInput("0", "requestsPerMonth").error).toBe(
      "Enter a number greater than 0.",
    );
    expect(normalizeNumericInput("-1", "avgOutputTokens").error).toBe(
      "Enter 0 or a positive number.",
    );
    expect(normalizeNumericInput("0.4", "requestsPerMonth")).toEqual({
      value: 1,
      error: null,
      notice: "Rounded up to the minimum of 1 request.",
    });
    expect(normalizeNumericInput("10.6", "avgInputTokens")).toEqual({
      value: 11,
      error: null,
      notice: "Rounded to a whole token count.",
    });
    expect(
      normalizeNumericInput("9007199254740992", "requestsPerMonth"),
    ).toEqual({
      value: Number.MAX_SAFE_INTEGER,
      error: null,
      notice: "Value capped at the maximum supported number.",
    });
  });

  it("reports when share percentages are clamped or normalized", () => {
    expect(normalizeSharePercent("120")).toEqual({
      value: 100,
      notice: "Share limited to 100%.",
    });
    expect(normalizeSharePercent("-5")).toEqual({
      value: 0,
      notice: "Share limited to 0%.",
    });
    expect(normalizeSharePercent("35.4")).toEqual({
      value: 35,
      notice: "Rounded to 35%.",
    });
    expect(normalizeSharePercent("")).toEqual({
      value: 0,
      notice: "Invalid percentage reset to 0%.",
    });
  });

  it("round-trips UTF-8 workloads through base64url URL params without +, /, or =", () => {
    const unicodeLines: WorkloadFormLine[] = [
      {
        ...SEED_WORKLOAD_LINES[0],
        label: "Support — 日本語 & café 🚀",
      },
      SEED_WORKLOAD_LINES[1],
    ];

    const encoded = encodeWorkloadToParam(unicodeLines);
    expect(encoded).not.toBeNull();
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(
      JSON.parse(Buffer.from(encoded!, "base64url").toString("utf8")),
    ).toEqual({
      version: WORKLOAD_SCHEMA_VERSION,
      lines: expect.any(Array),
    });

    const decoded = decodeWorkloadFromParam(encoded);
    expect(decoded).toEqual(unicodeLines);
  });

  it("preserves valid inferred-field metadata in URLs and local storage", () => {
    const inferredLine: WorkloadFormLine = {
      ...SEED_WORKLOAD_LINES[0],
      inferredFields: ["requestsPerMonth", "taskType"],
    };
    const encoded = encodeWorkloadToParam([inferredLine]);

    expect(decodeWorkloadFromParam(encoded)).toEqual([inferredLine]);

    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
      },
    });
    expect(writeStoredWorkload([inferredLine])).toBe(true);
    expect(readStoredWorkload()).toEqual([inferredLine]);
  });

  it("migrates compatible unversioned URL arrays and version-zero envelopes", () => {
    const encodeRawJson = (value: unknown): string =>
      Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
    const compactLine = {
      id: SEED_WORKLOAD_LINES[0].id,
      l: SEED_WORKLOAD_LINES[0].label,
      p: SEED_WORKLOAD_LINES[0].providerId,
      m: SEED_WORKLOAD_LINES[0].modelId,
      r: SEED_WORKLOAD_LINES[0].requestsPerMonth,
      i: SEED_WORKLOAD_LINES[0].avgInputTokens,
      o: SEED_WORKLOAD_LINES[0].avgOutputTokens,
      t: SEED_WORKLOAD_LINES[0].taskType,
      q: SEED_WORKLOAD_LINES[0].qualityRequirement,
      c: SEED_WORKLOAD_LINES[0].repeatedPrefixShare,
      b: SEED_WORKLOAD_LINES[0].batchShare,
    };

    expect(
      decodeWorkloadFromParam(encodeRawJson([SEED_WORKLOAD_LINES[0]])),
    ).toEqual([SEED_WORKLOAD_LINES[0]]);
    expect(decodeWorkloadFromParam(encodeRawJson([compactLine]))).toEqual([
      SEED_WORKLOAD_LINES[0],
    ]);
    expect(
      decodeWorkloadFromParam(
        encodeRawJson({ version: 0, lines: [compactLine] }),
      ),
    ).toEqual([SEED_WORKLOAD_LINES[0]]);
    expect(
      decodeWorkloadFromParam(encodeRawJson({ lines: [compactLine] })),
    ).toEqual([SEED_WORKLOAD_LINES[0]]);
  });

  it("returns null when encoded URL parameter exceeds 2048 chars or lines are empty", () => {
    expect(encodeWorkloadToParam([])).toBeNull();

    const manyLines: WorkloadFormLine[] = Array.from(
      { length: 20 },
      (_, index) => ({
        ...SEED_WORKLOAD_LINES[0],
        id: `line-${index + 1}`,
        label: `Very descriptive production workload line #${index + 1} with extra detail`,
      }),
    );

    expect(encodeWorkloadToParam(manyLines)).toBeNull();
  });

  it("returns null from decodeWorkloadFromParam on malformed, non-array, or invalid UTF-8 inputs", () => {
    expect(decodeWorkloadFromParam(null)).toBeNull();
    expect(decodeWorkloadFromParam(undefined)).toBeNull();
    expect(decodeWorkloadFromParam("")).toBeNull();
    expect(decodeWorkloadFromParam("not+valid/base64=")).toBeNull();
    expect(decodeWorkloadFromParam("!!!")).toBeNull();
    // Invalid UTF-8 byte sequence (0xff, 0xfe) in base64url
    expect(decodeWorkloadFromParam("__4")).toBeNull();

    const encodeRawJson = (value: unknown): string =>
      Buffer.from(JSON.stringify(value), "utf8").toString("base64url");

    expect(decodeWorkloadFromParam(encodeRawJson({ ok: true }))).toBeNull();
    expect(decodeWorkloadFromParam(encodeRawJson([]))).toBeNull();
    expect(decodeWorkloadFromParam(encodeRawJson([null]))).toBeNull();
    expect(decodeWorkloadFromParam(encodeRawJson([123]))).toBeNull();
    expect(decodeWorkloadFromParam(encodeRawJson(["bad"]))).toBeNull();
    expect(decodeWorkloadFromParam(encodeRawJson([{ ok: true }]))).toBeNull();
    expect(
      decodeWorkloadFromParam(
        encodeRawJson({
          version: WORKLOAD_SCHEMA_VERSION + 1,
          lines: SEED_WORKLOAD_LINES,
        }),
      ),
    ).toBeNull();
    expect(
      decodeWorkloadFromParam(
        encodeRawJson({ version: WORKLOAD_SCHEMA_VERSION, lines: {} }),
      ),
    ).toBeNull();
  });

  it("handles SSR and localStorage failures safely", () => {
    // In Node environment (window === undefined)
    expect(readStoredWorkload()).toBeNull();
    expect(() => writeStoredWorkload(SEED_WORKLOAD_LINES)).not.toThrow();

    // Browser-like storage throwing SecurityError
    const blockedStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    vi.stubGlobal("window", { localStorage: blockedStorage });
    expect(isWorkloadStorageAvailable()).toBe(false);
    expect(readStoredWorkload()).toBeNull();
    expect(writeStoredWorkload(SEED_WORKLOAD_LINES)).toBe(false);

    // Browser-like storage with valid round-trip and corrupt JSON handling
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };
    vi.stubGlobal("window", { localStorage: mockStorage });

    expect(isWorkloadStorageAvailable()).toBe(true);
    expect(writeStoredWorkload(SEED_WORKLOAD_LINES)).toBe(true);
    expect(JSON.parse(store.get(STORAGE_KEY)!)).toEqual({
      version: WORKLOAD_SCHEMA_VERSION,
      lines: SEED_WORKLOAD_LINES,
    });
    expect(readStoredWorkload()).toEqual(SEED_WORKLOAD_LINES);

    store.set(STORAGE_KEY, JSON.stringify(SEED_WORKLOAD_LINES));
    expect(readStoredWorkload()).toEqual(SEED_WORKLOAD_LINES);

    store.set(
      STORAGE_KEY,
      JSON.stringify({ version: 0, lines: SEED_WORKLOAD_LINES }),
    );
    expect(readStoredWorkload()).toEqual(SEED_WORKLOAD_LINES);

    store.set(
      STORAGE_KEY,
      JSON.stringify({
        version: WORKLOAD_SCHEMA_VERSION + 1,
        lines: SEED_WORKLOAD_LINES,
      }),
    );
    expect(readStoredWorkload()).toBeNull();

    store.set(STORAGE_KEY, JSON.stringify([{ ok: true }]));
    expect(readStoredWorkload()).toBeNull();

    store.set(STORAGE_KEY, "{not-valid-json");
    expect(readStoredWorkload()).toBeNull();
  });

  it("maps form lines to WorkloadLineInput[] compatible with calculateWorkloadReport", () => {
    const engineLines = toEngineWorkloadLines([
      {
        ...SEED_WORKLOAD_LINES[0],
        inferredFields: ["requestsPerMonth"],
      },
      SEED_WORKLOAD_LINES[1],
    ]);
    expect(engineLines).toHaveLength(2);
    expect("providerId" in engineLines[0]).toBe(false);
    expect("inferredFields" in engineLines[0]).toBe(false);

    const report = calculateWorkloadReport(engineLines);
    expect(report.lines).toHaveLength(2);
    expect(report.totals.currentMonthlyCost).toBeGreaterThan(0);
  });
});
