import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPublicReportSnapshot: vi.fn(),
}));

vi.mock("@/lib/public-reports-db", () => ({
  getPublicReportSnapshot: mocks.getPublicReportSnapshot,
}));

import OpenGraphImage from "./opengraph-image";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import { createSeedWorkload } from "@/lib/workload-form";
import { serializePublicReportContent } from "@/lib/public-report-schema";

const validSlug = "a".repeat(32);
const missingSlug = "b".repeat(32);
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function makeSnapshot() {
  const workloadLines = createSeedWorkload().map((line) => ({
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
  }));
  return {
    version: 1 as const,
    slug: validSlug,
    createdAt: "2026-12-21T00:00:00.000Z",
    report: serializePublicReportContent({
      report: calculateWorkloadReport(workloadLines),
      workloadLines,
    }),
  };
}

async function getPng(slug: string): Promise<Buffer> {
  const response = await OpenGraphImage({
    params: Promise.resolve({ slug }),
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/png");

  const image = Buffer.from(await response.arrayBuffer());
  expect(image.subarray(0, pngSignature.length)).toEqual(pngSignature);
  expect(image.readUInt32BE(16)).toBe(1200);
  expect(image.readUInt32BE(20)).toBe(630);
  return image;
}

describe("dynamic public report Open Graph image", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("renders a 1200x630 image from the safe snapshot savings figures", async () => {
    mocks.getPublicReportSnapshot.mockResolvedValue(makeSnapshot());

    const image = await getPng(validSlug);

    expect(mocks.getPublicReportSnapshot).toHaveBeenCalledWith(validSlug);
    expect(image.length).toBeGreaterThan(1_000);
  });

  it("returns a clean fallback image for a missing snapshot", async () => {
    mocks.getPublicReportSnapshot.mockResolvedValue(null);

    const fallbackImage = await getPng(missingSlug);

    expect(mocks.getPublicReportSnapshot).toHaveBeenCalledWith(missingSlug);
    expect(fallbackImage.length).toBeGreaterThan(1_000);
  });

  it("returns the fallback card if snapshot storage is unavailable", async () => {
    mocks.getPublicReportSnapshot.mockRejectedValue(
      new Error("private database connection and stack"),
    );

    const fallbackImage = await getPng(validSlug);

    expect(fallbackImage.length).toBeGreaterThan(1_000);
  });
});
