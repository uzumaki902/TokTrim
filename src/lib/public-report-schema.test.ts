import { describe, expect, it } from "vitest";
import {
  calculateWorkloadReport,
  type WorkloadLineInput,
} from "@/lib/cost-engine";
import { createSeedWorkload } from "@/lib/workload-form";
import {
  publicReportCreateRequestSchema,
  serializePublicReportContent,
} from "./public-report-schema";

function getWorkloadLines(): WorkloadLineInput[] {
  return createSeedWorkload().map((line) => ({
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
}

describe("public report serialization", () => {
  it("preserves report detail while excluding private and unrecognized fields", () => {
    const workloadLines = getWorkloadLines();
    const report = calculateWorkloadReport(workloadLines);
    const content = serializePublicReportContent({
      report: {
        ...report,
        email: "private-email-marker@example.com",
        companyName: "private-company-marker",
        ip: "private-ip-marker",
        headers: { authorization: "private-header-marker" },
        rawNotes: "private-notes-marker",
        lines: report.lines.map((line) => ({
          ...line,
          email: "nested-email-marker",
          companyName: "nested-company-marker",
          rawNotes: "nested-notes-marker",
        })),
      },
      workloadLines: workloadLines.map((line) => ({
        ...line,
        ip: "workload-ip-marker",
        headers: { cookie: "workload-header-marker" },
        rawNotes: "workload-notes-marker",
      })),
      email: "root-email-marker",
      companyName: "root-company-marker",
    });

    expect(content.lines).toHaveLength(workloadLines.length);
    expect(content.totals).toEqual(report.totals);
    expect(content.lines[0]).toMatchObject({
      currentModel: report.lines[0].currentModel,
      recommendedModel: report.lines[0].recommendedModel,
      currentMonthlyCost: report.lines[0].currentMonthlyCost,
      optimizedMonthlyCostWithMeterline:
        report.lines[0].optimizedMonthlyCostWithMeterline,
      monthlySavingsWithMeterline:
        report.lines[0].monthlySavingsWithMeterline,
      levers: report.lines[0].levers,
      workload: {
        modelId: workloadLines[0].modelId,
        requestsPerMonth: workloadLines[0].requestsPerMonth,
        avgInputTokens: workloadLines[0].avgInputTokens,
        avgOutputTokens: workloadLines[0].avgOutputTokens,
        taskType: workloadLines[0].taskType,
        providerId: "anthropic",
      },
    });

    const serialized = JSON.stringify(content);
    for (const privateMarker of [
      "private-email-marker",
      "private-company-marker",
      "private-ip-marker",
      "private-header-marker",
      "private-notes-marker",
      "nested-email-marker",
      "nested-company-marker",
      "nested-notes-marker",
      "workload-ip-marker",
      "workload-header-marker",
      "workload-notes-marker",
      "root-email-marker",
      "root-company-marker",
    ]) {
      expect(serialized).not.toContain(privateMarker);
    }
  });

  it("rejects a report whose line data does not match the workload", () => {
    const workloadLines = getWorkloadLines();
    const report = calculateWorkloadReport(workloadLines);

    expect(() =>
      serializePublicReportContent({
        report: {
          ...report,
          lines: report.lines.map((line, index) =>
            index === 0 ? { ...line, label: "Mismatched label" } : line,
          ),
        },
        workloadLines,
      }),
    ).toThrow("Report lines do not match the workload inputs.");
  });

  it("validates supported models, unique IDs, and the 1–8 line request bound", () => {
    const lines = getWorkloadLines();
    const parsed = publicReportCreateRequestSchema.safeParse({
      lines: [
        {
          ...lines[0],
          email: "private@example.com",
          rawNotes: "private",
        },
      ],
      companyName: "private",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.lines[0]).not.toHaveProperty("email");
      expect(parsed.data).not.toHaveProperty("companyName");
    }

    expect(
      publicReportCreateRequestSchema.safeParse({
        lines: [{ ...lines[0], modelId: "unknown-model" }],
      }).success,
    ).toBe(false);
    expect(
      publicReportCreateRequestSchema.safeParse({
        lines: [lines[0], lines[0]],
      }).success,
    ).toBe(false);
    expect(
      publicReportCreateRequestSchema.safeParse({
        lines: Array(9).fill(lines[0]),
      }).success,
    ).toBe(false);
  });
});
