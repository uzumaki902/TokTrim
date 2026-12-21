import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  publicReportSnapshotExists: vi.fn(),
}));

vi.mock("@/lib/public-reports-db", () => ({
  publicReportSnapshotExists: mocks.publicReportSnapshotExists,
}));

import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

describe("public report request preflight", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns an HTTP 404 with noindex metadata and a growth-loop CTA", async () => {
    mocks.publicReportSnapshotExists.mockResolvedValue(false);

    const response = await proxy(
      new NextRequest("https://toktrim.example/r/missing-public-report-slug"),
    );
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, follow");
    expect(html).toContain('<meta name="robots" content="noindex, follow">');
    expect(html).toContain("Report not found");
    expect(html).toContain('href="/?ref=shared-report"');
    expect(mocks.publicReportSnapshotExists).toHaveBeenCalledWith(
      "missing-public-report-slug",
    );
  });

  it("continues rendering for existing snapshots and service failures", async () => {
    mocks.publicReportSnapshotExists.mockResolvedValue(true);
    const found = await proxy(
      new NextRequest(`https://toktrim.example/r/${"a".repeat(32)}`),
    );

    mocks.publicReportSnapshotExists.mockRejectedValue(
      new Error("private database failure"),
    );
    const unavailable = await proxy(
      new NextRequest(`https://toktrim.example/r/${"b".repeat(32)}`),
    );

    expect(found.headers.get("x-middleware-next")).toBe("1");
    expect(unavailable.headers.get("x-middleware-next")).toBe("1");
  });

  it("skips the database preflight for RSC navigations", async () => {
    const response = await proxy(
      new NextRequest(`https://toktrim.example/r/${"a".repeat(32)}`, {
        headers: { RSC: "1" },
      }),
    );

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(mocks.publicReportSnapshotExists).not.toHaveBeenCalled();
  });
});
