import { NextResponse, type NextRequest } from "next/server";
import { publicReportSnapshotExists } from "@/lib/public-reports-db";

const NOT_FOUND_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="robots" content="noindex, follow">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#f7f8fc">
    <title>Report not found | TokTrim</title>
    <style>
      :root { color-scheme: light; font-family: Arial, Helvetica, sans-serif; color: #171923; background: #f7f8fc; }
      * { box-sizing: border-box; }
      body { display: grid; min-height: 100vh; margin: 0; place-items: center; padding: 24px; }
      main { width: min(100%, 720px); padding: clamp(28px, 6vw, 56px); border: 1px solid #e1e4ee; border-radius: 28px; background: #fff; box-shadow: 0 18px 60px -40px rgba(27,30,67,.28); }
      p { max-width: 560px; color: #555968; line-height: 1.7; }
      .eyebrow { color: #2418e8; font-size: 12px; font-weight: 700; letter-spacing: .2em; text-transform: uppercase; }
      a { display: inline-flex; min-height: 44px; align-items: center; margin-top: 12px; padding: 0 22px; border-radius: 999px; background: #2418e8; color: #fff; font-size: 14px; font-weight: 600; text-decoration: none; }
      a:focus-visible { outline: 3px solid #2418e8; outline-offset: 3px; }
      @media (prefers-color-scheme: dark) {
        :root { color-scheme: dark; color: #f1f2f8; background: #10111a; }
        main { border-color: #303342; background: #171923; }
        p { color: #c3c6d2; }
        .eyebrow { color: #a7a2ff; }
      }
    </style>
  </head>
  <body>
    <main>
      <p class="eyebrow">Shared report</p>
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
