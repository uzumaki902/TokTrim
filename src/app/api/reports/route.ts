import { calculateWorkloadReport } from "@/lib/cost-engine";
import { createPublicReportSnapshot } from "@/lib/public-reports-db";
import {
  publicReportCreateRequestSchema,
  serializePublicReportContent,
  type PublicReportContent,
} from "@/lib/public-report-schema";

const MAX_REQUEST_BODY_BYTES = 16 * 1024;

class RequestBodyTooLargeError extends Error {}

async function readJsonBody(request: Request): Promise<unknown> {
  const declaredLength = request.headers.get("content-length");
  if (
    declaredLength &&
    Number.isFinite(Number(declaredLength)) &&
    Number(declaredLength) > MAX_REQUEST_BODY_BYTES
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
    if (totalBytes > MAX_REQUEST_BODY_BYTES) {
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

export async function POST(request: Request): Promise<Response> {
  let requestBody: unknown;
  try {
    requestBody = await readJsonBody(request);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return Response.json(
        {
          ok: false,
          code: "BODY_TOO_LARGE",
          error: "Report request must be 16 KB or smaller.",
        },
        { status: 400 },
      );
    }
    return Response.json(
      {
        ok: false,
        code: "INVALID_JSON",
        error: "Request body must be valid JSON.",
      },
      { status: 400 },
    );
  }

  const parsedRequest = publicReportCreateRequestSchema.safeParse(requestBody);
  if (!parsedRequest.success) {
    return Response.json(
      {
        ok: false,
        code: "INVALID_WORKLOAD",
        error: "Provide 1 to 8 valid workload lines using supported models.",
      },
      { status: 400 },
    );
  }

  let publicReport: PublicReportContent;
  try {
    const report = calculateWorkloadReport(parsedRequest.data.lines);
    publicReport = serializePublicReportContent({
      report,
      workloadLines: parsedRequest.data.lines,
    });
  } catch {
    return Response.json(
      {
        ok: false,
        code: "INVALID_WORKLOAD",
        error: "The workload could not be calculated. Check its values and try again.",
      },
      { status: 400 },
    );
  }

  try {
    const snapshot = await createPublicReportSnapshot(publicReport);
    return Response.json(
      { ok: true, slug: snapshot.slug },
      { status: 201 },
    );
  } catch (error) {
    console.error("[api/reports] Failed to store public report snapshot", {
      name: error instanceof Error ? error.name : typeof error,
      message: error instanceof Error ? error.message : String(error),
      code: (error as { code?: unknown } | null)?.code,
    });
    return Response.json(
      {
        ok: false,
        code: "REPORT_STORE_UNAVAILABLE",
        error: "The report could not be saved right now.",
      },
      { status: 503 },
    );
  }
}
