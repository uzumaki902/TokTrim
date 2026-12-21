import { NextResponse, type NextRequest } from "next/server";
import { publicReportSnapshotExists } from "@/lib/public-reports-db";

const NOT_FOUND_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="robots" content="noindex, follow">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Report not found | TokTrim</title>
  </head>
  <body>
    <main>
      <h1>Report not found</h1>
      <p>This shared report does not exist or is no longer available.</p>
      <a href="/?ref=shared-report">Calculate your own stack</a>
    </main>
  </body>
</html>`;

export async function proxy(request: NextRequest): Promise<Response> {
  if (
    (request.method !== "GET" && request.method !== "HEAD") ||
    request.headers.get("rsc") === "1"
  ) {
    return NextResponse.next();
  }

  const slug = request.nextUrl.pathname.slice("/r/".length);

  try {
    if (await publicReportSnapshotExists(slug)) {
      return NextResponse.next();
    }
  } catch {
    return NextResponse.next();
  }

  return new Response(NOT_FOUND_HTML, {
    status: 404,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, follow",
    },
  });
}

export const config = {
  matcher: "/r/:slug",
};
