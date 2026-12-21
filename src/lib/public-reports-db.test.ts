import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockQuery = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("pg", () => ({
  Pool: vi.fn(function PoolMock() {
    return { query: mockQuery };
  }),
}));

import { Pool } from "pg";
import {
  calculateWorkloadReport,
  type WorkloadLineInput,
} from "@/lib/cost-engine";
import { createSeedWorkload } from "@/lib/workload-form";
import {
  createPublicReportSnapshot,
  getPublicReportSnapshot,
} from "./public-reports-db";
import { serializePublicReportContent } from "./public-report-schema";

const globalForPostgres = globalThis as typeof globalThis & {
  toktrimPostgresPool?: unknown;
};

function getPublicReport() {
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
  return serializePublicReportContent({
    report: calculateWorkloadReport(workloadLines),
    workloadLines,
  });
}

describe("public report snapshot persistence", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete globalForPostgres.toktrimPostgresPool;
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://postgres:password@db.example-ref.supabase.co:5432/postgres",
    );
  });

  afterEach(() => {
    delete globalForPostgres.toktrimPostgresPool;
    vi.unstubAllEnvs();
  });

  it("stores an allowlisted snapshot behind an unguessable slug", async () => {
    const createdAt = new Date("2026-12-21T00:00:00.000Z");
    mockQuery.mockResolvedValue({ rows: [{ created_at: createdAt }] });

    const snapshot = await createPublicReportSnapshot(getPublicReport());

    expect(snapshot.slug).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(snapshot.createdAt).toBe(createdAt.toISOString());
    expect(Pool).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: true },
      }),
    );
    const [query, values] = mockQuery.mock.calls[0];
    expect(query).toContain("INSERT INTO public.report_snapshots");
    expect(query).toContain("VALUES ($1, $2::jsonb)");
    expect(query).not.toContain(snapshot.slug);
    expect(values[0]).toBe(snapshot.slug);
    expect(JSON.parse(values[1])).toEqual(snapshot.report);
  });

  it("looks up valid slugs and returns null for unknown or malformed slugs", async () => {
    const slug = "a".repeat(32);
    const report = getPublicReport();
    const createdAt = new Date("2026-12-21T00:00:00.000Z");
    mockQuery.mockResolvedValue({
      rows: [{ snapshot: report, created_at: createdAt }],
    });

    await expect(getPublicReportSnapshot(slug)).resolves.toEqual({
      version: 1,
      slug,
      createdAt: createdAt.toISOString(),
      report,
    });

    mockQuery.mockResolvedValue({ rows: [] });
    await expect(getPublicReportSnapshot("b".repeat(32))).resolves.toBeNull();
    await expect(getPublicReportSnapshot("bad-slug")).resolves.toBeNull();
    expect(mockQuery).toHaveBeenCalledTimes(2);
  });

  it("fails explicitly when the database URL is missing", async () => {
    vi.stubEnv("DATABASE_URL", "");

    await expect(
      createPublicReportSnapshot(getPublicReport()),
    ).rejects.toThrow("DATABASE_URL is not configured.");
    expect(Pool).not.toHaveBeenCalled();
  });
});
