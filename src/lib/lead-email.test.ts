import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockSend = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("resend", () => ({
  Resend: vi.fn(function ResendMock() {
    return { emails: { send: mockSend } };
  }),
}));

import { Resend } from "resend";
import { sendLeadEmail } from "./lead-email";

const lead = {
  email: "person@example.com",
  annualSavingsLabel: "$12,000 per year",
  reportUrl: "https://toktrim.example/report/public-token",
};

describe("sendLeadEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("RESEND_API_KEY", "test-resend-key");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    mockSend.mockResolvedValue({
      data: { id: "email-id" },
      error: null,
      headers: {},
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the default sender and includes the report and savings summary", async () => {
    const result = await sendLeadEmail(lead);

    expect(result).toEqual({ emailSent: true });
    expect(Resend).toHaveBeenCalledWith("test-resend-key");
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "onboarding@resend.dev",
        to: "person@example.com",
        subject: "Your TokTrim savings summary",
        text: expect.stringContaining("$12,000 per year"),
      }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(mockSend.mock.calls[0][0].text).toContain(lead.reportUrl);
  });

  it("uses the configured sender when provided", async () => {
    vi.stubEnv("RESEND_FROM_EMAIL", "alerts@example.com");

    await sendLeadEmail(lead);

    expect(mockSend.mock.calls[0][0].from).toBe("alerts@example.com");
  });

  it("returns a safe non-fatal failure when Resend rejects delivery", async () => {
    mockSend.mockResolvedValue({
      data: null,
      error: { message: "sandbox recipient restriction with private data" },
      headers: {},
    });

    const result = await sendLeadEmail(lead);

    expect(result.emailSent).toBe(false);
    expect(result.note).toContain("Lead saved");
    expect(result.note).not.toContain("private data");
  });

  it("reports disabled email delivery without constructing a Resend client", async () => {
    vi.stubEnv("RESEND_API_KEY", "");

    const result = await sendLeadEmail(lead);

    expect(result).toMatchObject({ emailSent: false });
    expect(result.note).toContain("not configured");
    expect(Resend).not.toHaveBeenCalled();
    expect(mockSend).not.toHaveBeenCalled();
  });
});
