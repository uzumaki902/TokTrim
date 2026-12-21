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
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.stubEnv("RESEND_API_KEY", "test-resend-key");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    mockSend.mockResolvedValue({
      data: { id: "email-id" },
      error: null,
      headers: {},
    });
  });

  afterEach(() => {
    warnSpy.mockRestore();
    vi.useRealTimers();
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
    expect(warnSpy).toHaveBeenCalled();
  });

  it("aborts and reports a non-fatal failure when the send times out", async () => {
    vi.useFakeTimers();
    mockSend.mockImplementation(
      (_payload: unknown, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );

    const pending = sendLeadEmail(lead);
    await vi.advanceTimersByTimeAsync(8_000);
    const result = await pending;

    expect(result.emailSent).toBe(false);
    expect(result.note).toContain("Lead saved");
    expect(warnSpy).toHaveBeenCalled();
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
