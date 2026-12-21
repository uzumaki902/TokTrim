import "server-only";

import { Resend } from "resend";
import type { LeadRequest } from "@/lib/lead-schema";

const EMAIL_SEND_TIMEOUT_MS = 8_000;
const DEFAULT_FROM_EMAIL = "onboarding@resend.dev";
const EMAIL_FAILURE_NOTE =
  "Lead saved, but the confirmation email could not be sent.";

export interface LeadEmailResult {
  emailSent: boolean;
  note?: string;
}

export async function sendLeadEmail(
  lead: LeadRequest,
): Promise<LeadEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      emailSent: false,
      note: "Lead saved, but email delivery is not configured.",
    };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_FROM_EMAIL;
  const text = [
    "Thanks for sharing your workload with TokTrim.",
    lead.annualSavingsLabel
      ? `Estimated annual savings: ${lead.annualSavingsLabel}`
      : undefined,
    lead.reportUrl ? `View your report: ${lead.reportUrl}` : undefined,
    lead.reportId ? `Report ID: ${lead.reportId}` : undefined,
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n\n");
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    EMAIL_SEND_TIMEOUT_MS,
  );

  try {
    const result = await new Resend(apiKey).emails.send(
      {
        from,
        to: lead.email,
        subject: "Your TokTrim savings summary",
        text,
      },
      { signal: controller.signal },
    );

    if (result.error) {
      console.warn("[api/leads] Resend rejected the confirmation email", {
        message: result.error.message,
      });
      return { emailSent: false, note: EMAIL_FAILURE_NOTE };
    }

    return { emailSent: true };
  } catch (error) {
    console.warn("[api/leads] Confirmation email send failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : String(error),
    });
    return { emailSent: false, note: EMAIL_FAILURE_NOTE };
  } finally {
    clearTimeout(timeout);
  }
}
