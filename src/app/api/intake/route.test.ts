import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const guardrailStoreMocks = vi.hoisted(() => ({
  getIntakeGuardrailStores: vi.fn(),
}));

vi.mock("@/lib/intake-stores", () => ({
  getIntakeGuardrailStores: guardrailStoreMocks.getIntakeGuardrailStores,
}));

import { POST } from "./route";

const validLine = {
  label: "Support chat",
  providerId: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 40_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 400,
  taskType: "chat",
  qualityRequirement: "good enough is fine",
  repeatedPrefixShare: 0.25,
  batchShare: 0,
  inferredFields: ["requestsPerMonth"],
};

function makeRequest(body: unknown): Request {
  return new Request("http://localhost/api/intake", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeGeminiResponse(text: string): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text }] } }],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

function allowGuardrails() {
  const stores = {
    rateLimitStore: {
      consume: vi.fn().mockResolvedValue({
        allowed: true,
        remaining: 9,
        retryAfterSeconds: 60,
      }),
    },
    spendLedgerStore: {
      reserveSpend: vi.fn().mockResolvedValue({
        allowed: true,
        projectedSpendUsd: 0.01,
      }),
    },
  };
  guardrailStoreMocks.getIntakeGuardrailStores.mockReturnValue(stores);
  return stores;
}

describe("POST /api/intake", () => {
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubGlobal("fetch", vi.fn());
    allowGuardrails();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns 400 for invalid and overlong workload descriptions", async () => {
    const emptyResponse = await POST(makeRequest({ text: "   " }));
    const oversizedResponse = await POST(
      makeRequest({ text: "x".repeat(2001) }),
    );

    expect(emptyResponse.status).toBe(400);
    expect(await emptyResponse.json()).toMatchObject({
      code: "INVALID_REQUEST",
    });
    expect(oversizedResponse.status).toBe(400);
    expect(await oversizedResponse.json()).toMatchObject({
      code: "INVALID_REQUEST",
      error: "Description must be 2000 characters or fewer.",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns a manual fallback when the server API key is missing", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");

    const response = await POST(makeRequest({ text: "A support chatbot" }));

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      code: "AI_DISABLED",
      fallback: "manual",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns a manual fallback when Gemini returns malformed JSON", async () => {
    vi.mocked(fetch).mockResolvedValue(makeGeminiResponse("{not json"));

    const response = await POST(makeRequest({ text: "A support chatbot" }));

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({
      code: "INVALID_AI_OUTPUT",
      fallback: "manual",
    });
  });

  it("returns 429 before Gemini when the per-IP rate limit is reached", async () => {
    const stores = allowGuardrails();
    stores.rateLimitStore.consume.mockResolvedValue({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 23,
    });

    const response = await POST(makeRequest({ text: "A support chatbot" }));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("23");
    expect(await response.json()).toMatchObject({
      code: "RATE_LIMITED",
      fallback: "manual",
    });
    expect(stores.spendLedgerStore.reserveSpend).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns 429 before Gemini when the daily spend cap is reached", async () => {
    const stores = allowGuardrails();
    stores.spendLedgerStore.reserveSpend.mockResolvedValue({
      allowed: false,
      projectedSpendUsd: 5.01,
    });

    const response = await POST(makeRequest({ text: "A support chatbot" }));

    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      code: "DAILY_SPEND_CAP_REACHED",
      fallback: "manual",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fails closed with manual fallback when the spend ledger is unavailable", async () => {
    const stores = allowGuardrails();
    guardrailStoreMocks.getIntakeGuardrailStores.mockReturnValue({
      rateLimitStore: stores.rateLimitStore,
    });

    const response = await POST(makeRequest({ text: "A support chatbot" }));

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      code: "SPEND_LEDGER_UNAVAILABLE",
      fallback: "manual",
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fails closed without leaking errors when the rate-limit store throws", async () => {
    const stores = allowGuardrails();
    stores.rateLimitStore.consume.mockRejectedValue(
      new Error("private Redis detail"),
    );

    const response = await POST(makeRequest({ text: "A support chatbot" }));
    const body = await response.text();

    expect(response.status).toBe(503);
    expect(body).toContain("GUARDRAILS_UNAVAILABLE");
    expect(body).not.toContain("private Redis detail");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("requests bounded JSON output and returns validated workload lines", async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeGeminiResponse(JSON.stringify({ lines: [validLine] })),
    );

    const response = await POST(makeRequest({ text: "A support chatbot" }));
    const responseBody = await response.json();
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    const requestBody = JSON.parse(String(init?.body));

    expect(response.status).toBe(200);
    expect(responseBody.lines).toHaveLength(1);
    expect(responseBody.lines[0]).toMatchObject({
      providerId: "openai",
      modelId: "gpt-6.3-astra",
      inferredFields: ["requestsPerMonth"],
    });
    expect(String(url)).toContain("gemini-helium:generateContent");
    expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(
      "test-gemini-key",
    );
    expect(requestBody.generationConfig).toMatchObject({
      responseMimeType: "application/json",
      maxOutputTokens: 1024,
    });
    expect(JSON.stringify(responseBody)).not.toContain("test-gemini-key");
  });
});
