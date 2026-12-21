import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPublicReportSnapshot: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("@/lib/public-reports-db", () => ({
  getPublicReportSnapshot: mocks.getPublicReportSnapshot,
}));
vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
}));

import PublicSharePage, { generateMetadata } from "./page";
import PublicReportNotFound, {
  metadata as notFoundMetadata,
} from "./not-found";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import { createSeedWorkload } from "@/lib/workload-form";
import { serializePublicReportContent } from "@/lib/public-report-schema";

const slug = "a".repeat(32);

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
    slug,
    createdAt: "2026-12-21T00:00:00.000Z",
    report: serializePublicReportContent({
      report: calculateWorkloadReport(workloadLines),
      workloadLines,
    }),
  };
}

describe("/r/[slug]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("renders the safe snapshot and a non-PII growth-loop CTA", async () => {
    const snapshot = makeSnapshot();
    mocks.getPublicReportSnapshot.mockResolvedValue(snapshot);

    const element = await PublicSharePage({
      params: Promise.resolve({ slug }),
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("LLM workload cost estimate");
    expect(html).toContain("Workload breakdown");
    expect(html).toContain("40,000 requests/month");
    expect(html).toContain("2,000 input tokens");
    expect(html).toContain("Calculate your own stack");
    expect(html).toContain('href="/?ref=shared-report"');
    expect(html).not.toContain("email");
    expect(html).not.toContain("companyName");
  });

  it("sets no-index metadata while exposing Open Graph and X card tags", async () => {
    mocks.getPublicReportSnapshot.mockResolvedValue(makeSnapshot());

    const metadata = await generateMetadata({
      params: Promise.resolve({ slug }),
    });

    expect(metadata.robots).toMatchObject({
      index: false,
      follow: true,
      googleBot: { index: false, follow: true },
    });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      title: "TokTrim shared workload estimate",
      images: [
        {
          url: `/r/${slug}/opengraph-image`,
          width: 1200,
          height: 630,
        },
      ],
    });
    expect(metadata.twitter).toMatchObject({
      card: "summary_large_image",
      title: "TokTrim shared workload estimate",
      images: [`/r/${slug}/opengraph-image`],
    });
  });

  it("keeps missing and unavailable reports noindexed without exposing errors", async () => {
    mocks.getPublicReportSnapshot.mockResolvedValue(null);
    const missing = await generateMetadata({
      params: Promise.resolve({ slug: "d".repeat(32) }),
    });

    mocks.getPublicReportSnapshot.mockRejectedValue(
      new Error("private database failure"),
    );
    const unavailable = await generateMetadata({
      params: Promise.resolve({ slug: "e".repeat(32) }),
    });

    for (const metadata of [missing, unavailable]) {
      expect(metadata.robots).toMatchObject({
        index: false,
        follow: true,
        googleBot: { index: false, follow: true },
      });
      expect(metadata.title).toContain("TokTrim");
      expect(JSON.stringify(metadata)).not.toContain("private database failure");
    }
  });

  it("renders a not-found boundary for an unknown share slug", async () => {
    mocks.getPublicReportSnapshot.mockResolvedValue(null);

    await expect(
      PublicSharePage({ params: Promise.resolve({ slug: "b".repeat(32) }) }),
    ).rejects.toThrow("NOT_FOUND");
    expect(mocks.notFound).toHaveBeenCalledOnce();
  });

  it("provides a noindex not-found page with a safe growth-loop CTA", () => {
    const html = renderToStaticMarkup(<PublicReportNotFound />);

    expect(notFoundMetadata.robots).toMatchObject({
      index: false,
      follow: true,
      googleBot: { index: false, follow: true },
    });
    expect(html).toContain("Report not found");
    expect(html).toContain("This shared report does not exist or is no longer available.");
    expect(html).toContain('href="/?ref=shared-report"');
    expect(html).toContain("Calculate your own stack");
  });

  it("does not render database errors when a snapshot cannot be loaded", async () => {
    mocks.getPublicReportSnapshot.mockRejectedValue(
      new Error("private database password and stack"),
    );

    const element = await PublicSharePage({
      params: Promise.resolve({ slug: "c".repeat(32) }),
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("Report temporarily unavailable");
    expect(html).not.toContain("private database password");
    expect(html).not.toContain("stack");
  });
});
