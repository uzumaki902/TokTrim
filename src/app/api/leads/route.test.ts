import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getIntakeGuardrailStores: vi.fn(),
  insertLead: vi.fn(),
  sendLeadEmail: vi.fn(),
}));

vi.mock("@/lib/intake-stores", () => ({
  getIntakeGuardrailStores: mocks.getIntakeGuardrailStores,
}));
vi.mock("@/lib/leads-db", () => ({
  insertLead: mocks.insertLead,
}));
vi.mock("@/lib/lead-email", () => ({
  sendLeadEmail: mocks.sendLeadEmail,
}));

import { POST } from "./route";

const validLead = {
  email: "person@example.com",
  companyName: "Example Corp",
  role: "Engineering",
  monthlySpendBand: "$1k-$5k",
  reportId: "report-123",
  annualSavingsLabel: "$12,000 per year",
  reportUrl: "https://toktrim.example/report/public-token",
};

function makeRequest(body: unknown): Request {
  return makeRawRequest(JSON.stringify(body));
}

function makeRawRequest(body: string): Request {
  return new Request("http://localhost/api/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

function configureStores() {
  const rateLimitStore = {
    consume: vi.fn().mockResolvedValue({
      allowed: true,
      remaining: 9,
      retryAfterSeconds: 60,
    }),
  };
  mocks.getIntakeGuardrailStores.mockReturnValue({
    backend: "memory",
    rateLimitStore,
  });
  return rateLimitStore;
}

describe("POST /api/leads", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    configureStores();
    mocks.insertLead.mockResolvedValue(undefined);
    mocks.sendLeadEmail.mockResolvedValue({ emailSent: true });
  });

  afterEach(() => {
    warnSpy.mockRestore();
    vi.unstubAllEnvs();
  });

  it("rejects malformed, oversized, and invalid lead data before saving", async () => {
    const malformedResponse = await POST(makeRawRequest("{"));
    const oversizedResponse = await POST(
      makeRawRequest(" ".repeat(8 * 1024 + 1)),
    );
    const invalidResponse = await POST(
      makeRequest({
        ...validLead,
        email: "not-an-email",
        companyName: "x".repeat(121),
        reportUrl: "javascript:alert(1)",
      }),
    );

    expect(malformedResponse.status).toBe(400);
    expect(await malformedResponse.json()).toMatchObject({
      code: "INVALID_JSON",
    });
    expect(oversizedResponse.status).toBe(400);
    expect(await oversizedResponse.json()).toMatchObject({
      code: "BODY_TOO_LARGE",
    });
    expect(invalidResponse.status).toBe(400);
    expect(await invalidResponse.json()).toMatchObject({
      code: "INVALID_LEAD",
    });
    expect(mocks.getIntakeGuardrailStores).not.toHaveBeenCalled();
    expect(mocks.insertLead).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After when the per-IP limiter rejects the request", async () => {
    const rateLimitStore = configureStores();
    rateLimitStore.consume.mockResolvedValue({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 45,
    });

    const response = await POST(makeRequest(validLead));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("45");
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "RATE_LIMITED",
    });
    expect(mocks.insertLead).not.toHaveBeenCalled();
    expect(mocks.sendLeadEmail).not.toHaveBeenCalled();
  });

  it("fails closed when no shared production rate-limit store is available", async () => {
    mocks.getIntakeGuardrailStores.mockReturnValue({
      backend: "unavailable",
      rateLimitStore: { consume: vi.fn() },
    });

    const response = await POST(makeRequest(validLead));

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      code: "RATE_LIMITER_UNAVAILABLE",
    });
    expect(mocks.insertLead).not.toHaveBeenCalled();
  });

  it("returns a clean 500 when Postgres cannot save the lead", async () => {
    mocks.insertLead.mockRejectedValue(
      new Error("private connection string and database stack"),
    );

    const response = await POST(makeRequest(validLead));
    const body = await response.text();

    expect(response.status).toBe(500);
    expect(body).toContain("LEAD_SAVE_FAILED");
    expect(body).not.toContain("private connection string");
    expect(body).not.toContain("database stack");
    expect(mocks.sendLeadEmail).not.toHaveBeenCalled();
  });

  it("saves the lead and returns 201 even if transactional email fails", async () => {
    mocks.sendLeadEmail.mockResolvedValue({
      emailSent: false,
      note: "Lead saved, but the confirmation email could not be sent.",
    });

    const response = await POST(makeRequest(validLead));

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      ok: true,
      emailSent: false,
      note: "Lead saved, but the confirmation email could not be sent.",
    });
    expect(mocks.insertLead).toHaveBeenCalledWith(validLead);
    expect(mocks.sendLeadEmail).toHaveBeenCalledWith(validLead);
  });

  it("keeps the persisted lead and returns 201 when the email helper throws", async () => {
    mocks.sendLeadEmail.mockRejectedValue(
      new Error("AbortError: confirmation email timed out"),
    );

    const response = await POST(makeRequest(validLead));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body).toMatchObject({ ok: true, emailSent: false });
    expect(body.note).toContain("Lead saved");
    expect(mocks.insertLead).toHaveBeenCalledWith(validLead);
    expect(mocks.sendLeadEmail).toHaveBeenCalledWith(validLead);
    expect(warnSpy).toHaveBeenCalled();
  });

  it("persists the lead before attempting the confirmation email", async () => {
    const response = await POST(makeRequest(validLead));

    expect(response.status).toBe(201);
    expect(mocks.insertLead.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.sendLeadEmail.mock.invocationCallOrder[0],
    );
  });

  it("returns 201 with emailSent true after a successful lead and email", async () => {
    const response = await POST(makeRequest(validLead));

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, emailSent: true });
    expect(mocks.insertLead).toHaveBeenCalledWith(validLead);
    expect(mocks.sendLeadEmail).toHaveBeenCalledWith(validLead);
  });
});
