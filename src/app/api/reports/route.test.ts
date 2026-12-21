import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createPublicReportSnapshot: vi.fn(),
  getPublicReportSnapshot: vi.fn(),
}));

vi.mock("@/lib/public-reports-db", () => ({
  createPublicReportSnapshot: mocks.createPublicReportSnapshot,
  getPublicReportSnapshot: mocks.getPublicReportSnapshot,
}));

import { GET } from "./[slug]/route";
import { POST } from "./route";
import {
  calculateWorkloadReport,
  type WorkloadLineInput,
} from "@/lib/cost-engine";
import { createSeedWorkload } from "@/lib/workload-form";
import { serializePublicReportContent } from "@/lib/public-report-schema";

const slug = "a".repeat(32);

function makeRequest(body: string): Request {
  return new Request("http://localhost/api/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

function validRequestBody() {
  return { lines: createSeedWorkload() };
}

function makeSnapshot() {
  const workloadLines: WorkloadLineInput[] = createSeedWorkload().map(
    (line) => ({
      id: line.id,
      label: line.label,
      modelId: line.modelId,
      requestsPerMonth: line.requestsPerMonth,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: line.repeatedPrefixShare,
      batchShare: line.batchShare,
    }),
  );
  return {
    version: 1 as const,
    slug,
    createdAt: "2026-12-21T00:00:00.000Z",
    report: serializePublicReportContent({
      report: calculateWorkloadReport(workloadLines),
      workloadLines,
    }),
  };
}

describe("/api/reports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createPublicReportSnapshot.mockImplementation(
      async (report: ReturnType<typeof serializePublicReportContent>) => ({
      ...makeSnapshot(),
      report,
      }),
    );
    mocks.getPublicReportSnapshot.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("calculates and stores a PII-stripped public snapshot", async () => {
    const body = validRequestBody();
    const response = await POST(
      makeRequest(
        JSON.stringify({
          ...body,
          email: "route-private-email-marker@example.com",
          companyName: "route-private-company-marker",
          lines: body.lines.map((line) => ({
            ...line,
            ip: "route-private-ip-marker",
            headers: { authorization: "route-private-header-marker" },
            rawNotes: "route-private-notes-marker",
          })),
        }),
      ),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, slug });
    expect(mocks.createPublicReportSnapshot).toHaveBeenCalledTimes(1);
    const serialized = JSON.stringify(
      mocks.createPublicReportSnapshot.mock.calls[0][0],
    );
    for (const privateMarker of [
      "route-private-email-marker",
      "route-private-company-marker",
      "route-private-ip-marker",
      "route-private-header-marker",
      "route-private-notes-marker",
    ]) {
      expect(serialized).not.toContain(privateMarker);
    }
  });

  it("rejects malformed, oversized, and invalid workload requests", async () => {
    const malformed = await POST(makeRequest("{"));
    const oversized = await POST(
      makeRequest(`{"lines":[],"extra":"${"x".repeat(16 * 1024)}"}`),
    );
    const invalid = await POST(
      makeRequest(
        JSON.stringify({
          lines: [{ ...createSeedWorkload()[0], modelId: "unknown-model" }],
        }),
      ),
    );

    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toMatchObject({ code: "INVALID_JSON" });
    expect(oversized.status).toBe(400);
    expect(await oversized.json()).toMatchObject({ code: "BODY_TOO_LARGE" });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ code: "INVALID_WORKLOAD" });
    expect(mocks.createPublicReportSnapshot).not.toHaveBeenCalled();
  });

  it("returns a clean unavailable response when snapshot persistence fails", async () => {
    mocks.createPublicReportSnapshot.mockRejectedValue(
      new Error("private database connection and stack"),
    );

    const response = await POST(makeRequest(JSON.stringify(validRequestBody())));
    const responseText = await response.text();

    expect(response.status).toBe(503);
    expect(responseText).toContain("REPORT_STORE_UNAVAILABLE");
    expect(responseText).not.toContain("private database connection");
    expect(responseText).not.toContain("stack");
  });

  it("returns the public snapshot and clean 404/503 lookup responses", async () => {
    const snapshot = makeSnapshot();
    mocks.getPublicReportSnapshot.mockResolvedValueOnce(snapshot);

    const found = await GET(new Request(`http://localhost/api/reports/${slug}`), {
      params: Promise.resolve({ slug }),
    });
    expect(found.status).toBe(200);
    expect(await found.json()).toEqual(snapshot);

    const missing = await GET(
      new Request(`http://localhost/api/reports/${"b".repeat(32)}`),
      { params: Promise.resolve({ slug: "b".repeat(32) }) },
    );
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ code: "REPORT_NOT_FOUND" });

    mocks.getPublicReportSnapshot.mockRejectedValue(
      new Error("private database stack"),
    );
    const unavailable = await GET(
      new Request(`http://localhost/api/reports/${slug}`),
      { params: Promise.resolve({ slug }) },
    );
    const body = await unavailable.text();
    expect(unavailable.status).toBe(503);
    expect(body).toContain("REPORT_LOOKUP_UNAVAILABLE");
    expect(body).not.toContain("private database stack");
  });
});
