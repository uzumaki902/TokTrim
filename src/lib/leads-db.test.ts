import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockQuery = vi.hoisted(() => vi.fn());

vi.mock("server-only", () => ({}));
vi.mock("pg", () => ({
  Pool: vi.fn(function PoolMock() {
    return { query: mockQuery };
  }),
}));

import { Pool } from "pg";
import { insertLead } from "./leads-db";

const lead = {
  email: "person@example.com",
  companyName: "Example Corp",
  role: "Engineering",
  monthlySpendBand: "$1k-$5k",
  reportId: "report-123",
  annualSavingsLabel: "$12,000 per year",
  reportUrl: "https://toktrim.example/report/public-token",
};

const globalForPostgres = globalThis as typeof globalThis & {
  toktrimPostgresPool?: unknown;
};

describe("insertLead", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete globalForPostgres.toktrimPostgresPool;
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://postgres:password@db.example-ref.supabase.co:5432/postgres",
    );
    mockQuery.mockResolvedValue({ rows: [] });
  });

  afterEach(() => {
    delete globalForPostgres.toktrimPostgresPool;
    vi.unstubAllEnvs();
  });

  it("uses a parameterized insert and enables verified TLS for Supabase", async () => {
    await insertLead(lead);

    expect(Pool).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: true },
      }),
    );
    const [query, values] = mockQuery.mock.calls[0];
    expect(query).toContain("INSERT INTO public.leads");
    expect(query).toContain("VALUES ($1, $2, $3, $4, $5, $6, $7)");
    expect(query).not.toContain(lead.email);
    expect(values).toEqual([
      lead.email,
      lead.companyName,
      lead.role,
      lead.monthlySpendBand,
      lead.reportId,
      lead.annualSavingsLabel,
      lead.reportUrl,
    ]);
  });

  it("fails explicitly when DATABASE_URL is not configured", async () => {
    vi.stubEnv("DATABASE_URL", "");

    await expect(insertLead(lead)).rejects.toThrow(
      "DATABASE_URL is not configured.",
    );
    expect(Pool).not.toHaveBeenCalled();
  });
});
