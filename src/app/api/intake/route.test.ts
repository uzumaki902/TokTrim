import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

describe("POST /api/intake", () => {
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubGlobal("fetch", vi.fn());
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
