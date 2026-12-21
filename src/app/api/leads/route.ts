import {
  enforceIntakeGuardrails,
  type IntakeGuardResult,
} from "@/lib/intake-guardrails";
import { getIntakeGuardrailStores } from "@/lib/intake-stores";
import { sendLeadEmail } from "@/lib/lead-email";
import { leadRequestSchema } from "@/lib/lead-schema";
import { insertLead } from "@/lib/leads-db";

const MAX_LEAD_BODY_BYTES = 8 * 1024;
const INVALID_BODY_ERROR =
  "Lead details are invalid. Check the email address, optional field lengths, and report URL.";
const EMAIL_FAILURE_NOTE =
  "Lead saved, but the confirmation email could not be sent.";

class RequestBodyTooLargeError extends Error {}

async function readJsonBody(request: Request): Promise<unknown> {
  const declaredLength = request.headers.get("content-length");
  if (
    declaredLength &&
    Number.isFinite(Number(declaredLength)) &&
    Number(declaredLength) > MAX_LEAD_BODY_BYTES
  ) {
    throw new RequestBodyTooLargeError();
  }

  if (!request.body) {
    throw new SyntaxError("Request body is empty.");
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let bodyText = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    totalBytes += value.byteLength;
    if (totalBytes > MAX_LEAD_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new RequestBodyTooLargeError();
    }

    bodyText += decoder.decode(value, { stream: true });
  }

  bodyText += decoder.decode();
  try {
    return JSON.parse(bodyText);
  } catch {
    throw new SyntaxError("Request body is not valid JSON.");
  }
}

function errorResponse(
  status: number,
  code: string,
  error: string,
  headers?: HeadersInit,
): Response {
  return Response.json({ ok: false, code, error }, { status, headers });
}

export async function POST(request: Request): Promise<Response> {
  let requestBody: unknown;
  try {
    requestBody = await readJsonBody(request);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return errorResponse(
        400,
        "BODY_TOO_LARGE",
        "Lead request must be 8 KB or smaller.",
      );
    }
    return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsedLead = leadRequestSchema.safeParse(requestBody);
  if (!parsedLead.success) {
    return errorResponse(400, "INVALID_LEAD", INVALID_BODY_ERROR);
  }

  let guardrailResult: IntakeGuardResult;
  try {
    const stores = getIntakeGuardrailStores();
    if (stores.backend === "unavailable") {
      return errorResponse(
        500,
        "RATE_LIMITER_UNAVAILABLE",
        "Lead submissions are temporarily unavailable. Please try again later.",
      );
    }

    guardrailResult = await enforceIntakeGuardrails({
      headers: request.headers,
      scope: "lead",
      inputTextLength: 0,
      systemPromptChars: 0,
      rates: {
        inputUsdPer1MTokens: 0,
        outputUsdPer1MTokens: 0,
      },
      rateLimitStore: stores.rateLimitStore,
    });
  } catch {
    return errorResponse(
      500,
      "RATE_LIMITER_UNAVAILABLE",
      "Lead submissions are temporarily unavailable. Please try again later.",
    );
  }

  if (!guardrailResult.ok) {
    const headers =
      guardrailResult.retryAfterSeconds !== undefined
        ? { "Retry-After": String(guardrailResult.retryAfterSeconds) }
        : undefined;
    return errorResponse(
      guardrailResult.status === 429 ? 429 : 500,
      guardrailResult.reason === "rate_limited"
        ? "RATE_LIMITED"
        : "RATE_LIMITER_UNAVAILABLE",
      guardrailResult.reason === "rate_limited"
        ? "Too many lead submissions. Wait before trying again."
        : "Lead submissions are temporarily unavailable. Please try again later.",
      headers,
    );
  }

  try {
    await insertLead(parsedLead.data);
  } catch {
    return errorResponse(
      500,
      "LEAD_SAVE_FAILED",
      "Lead could not be saved. Please try again later.",
    );
  }

  let emailResult: Awaited<ReturnType<typeof sendLeadEmail>>;
  try {
    emailResult = await sendLeadEmail(parsedLead.data);
  } catch (error) {
    console.warn("[api/leads] Confirmation email failed; lead was saved", {
      name: error instanceof Error ? error.name : "UnknownError",
      message: error instanceof Error ? error.message : String(error),
    });
    emailResult = { emailSent: false, note: EMAIL_FAILURE_NOTE };
  }

  return Response.json(
    {
      ok: true,
      emailSent: emailResult.emailSent,
      ...(!emailResult.emailSent
        ? { note: emailResult.note ?? EMAIL_FAILURE_NOTE }
        : {}),
    },
    { status: 201 },
  );
}
