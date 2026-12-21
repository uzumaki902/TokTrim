import { getPublicReportSnapshot } from "@/lib/public-reports-db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await context.params;

  try {
    const snapshot = await getPublicReportSnapshot(slug);
    if (!snapshot) {
      return Response.json(
        { ok: false, code: "REPORT_NOT_FOUND", error: "Report not found." },
        { status: 404 },
      );
    }
    return Response.json(snapshot);
  } catch (error) {
    console.error("[api/reports/:slug] Failed to load public report snapshot", {
      name: error instanceof Error ? error.name : typeof error,
      message: error instanceof Error ? error.message : String(error),
      code: (error as { code?: unknown } | null)?.code,
    });
    return Response.json(
      {
        ok: false,
        code: "REPORT_LOOKUP_UNAVAILABLE",
        error: "The report could not be loaded right now.",
      },
      { status: 503 },
    );
  }
}
