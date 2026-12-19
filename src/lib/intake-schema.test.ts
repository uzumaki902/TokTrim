import { describe, expect, it } from "vitest";
import {
  MAX_INTAKE_TEXT_LENGTH,
  intakeRequestSchema,
  parseAndValidateIntakeOutput,
} from "@/lib/intake-schema";
import { getModelsForProvider } from "@/lib/workload-form";

describe("intakeRequestSchema", () => {
  it("accepts non-empty workload text within the character limit", () => {
    const result = intakeRequestSchema.safeParse({
      text: "We run a support bot on GPT-4-class models, 40k chats/month.",
    });

    expect(result.success).toBe(true);
  });

  it("rejects empty strings and text exceeding MAX_INTAKE_TEXT_LENGTH", () => {
    expect(intakeRequestSchema.safeParse({ text: "" }).success).toBe(false);
    expect(intakeRequestSchema.safeParse({ text: "   " }).success).toBe(false);
    expect(
      intakeRequestSchema.safeParse({
        text: "a".repeat(MAX_INTAKE_TEXT_LENGTH + 1),
      }).success,
    ).toBe(false);
  });

  it("rejects non-string payloads", () => {
    expect(intakeRequestSchema.safeParse({ text: 123 }).success).toBe(false);
    expect(intakeRequestSchema.safeParse({}).success).toBe(false);
  });
});

describe("parseAndValidateIntakeOutput", () => {
  it("accepts a valid 2-line payload, resolves catalog models, and preserves inferredFields", () => {
    const openaiModels = getModelsForProvider("openai");
    const anthropicModels = getModelsForProvider("anthropic");

    expect(openaiModels.length).toBeGreaterThan(0);
    expect(anthropicModels.length).toBeGreaterThan(0);

    const payload = JSON.stringify({
      lines: [
        {
          label: "Support bot",
          providerId: "openai",
          modelId: "non-existent-openai-model",
          requestsPerMonth: 40_000,
          avgInputTokens: 1500,
          avgOutputTokens: 350,
          taskType: "chat",
          qualityRequirement: "good enough is fine",
          repeatedPrefixShare: 0.6,
          batchShare: 0,
          inferredFields: ["avgInputTokens", "batchShare"],
        },
        {
          label: "Nightly ticket tagging",
          providerId: "anthropic",
          modelId: anthropicModels[0].id,
          requestsPerMonth: 200_000,
          avgInputTokens: 800,
          avgOutputTokens: 80,
          taskType: "classification/extraction",
          qualityRequirement: "cheapest that works",
          repeatedPrefixShare: 0.2,
          batchShare: 1,
          inferredFields: ["batchShare", "batchShare"],
        },
      ],
    });

    const result = parseAndValidateIntakeOutput(payload);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.lines).toHaveLength(2);
    expect(
      openaiModels.some((model) => model.id === result.lines[0].modelId),
    ).toBe(true);
    expect(result.lines[0].inferredFields).toEqual([
      "avgInputTokens",
      "batchShare",
    ]);
    expect(result.lines[1].inferredFields).toEqual(["batchShare"]);
  });

  it("returns ok: false on malformed JSON", () => {
    const result = parseAndValidateIntakeOutput("{not json");

    expect(result.ok).toBe(false);
  });

  it("returns ok: false on out-of-bounds shares, negative requests, or empty lines", () => {
    const outOfRangePrefix = JSON.stringify({
      lines: [
        {
          label: "Bad prefix",
          providerId: "openai",
          modelId: "gpt-4o",
          requestsPerMonth: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good enough is fine",
          repeatedPrefixShare: 1.5,
          batchShare: 0,
          inferredFields: [],
        },
      ],
    });

    const negativeRequests = JSON.stringify({
      lines: [
        {
          label: "Negative volume",
          providerId: "openai",
          modelId: "gpt-4o",
          requestsPerMonth: -10,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good enough is fine",
          repeatedPrefixShare: 0.2,
          batchShare: 0,
          inferredFields: [],
        },
      ],
    });

    const emptyLines = JSON.stringify({ lines: [] });

    expect(parseAndValidateIntakeOutput(outOfRangePrefix).ok).toBe(false);
    expect(parseAndValidateIntakeOutput(negativeRequests).ok).toBe(false);
    expect(parseAndValidateIntakeOutput(emptyLines).ok).toBe(false);
  });
});
