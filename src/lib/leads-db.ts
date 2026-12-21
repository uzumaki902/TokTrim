import "server-only";

import { Pool } from "pg";
import type { LeadRequest } from "@/lib/lead-schema";

const globalForLeads = globalThis as typeof globalThis & {
  toktrimLeadsPool?: Pool;
};

function getPool(connectionString: string): Pool {
  if (globalForLeads.toktrimLeadsPool) {
    return globalForLeads.toktrimLeadsPool;
  }

  const hostname = new URL(connectionString).hostname.toLowerCase();
  const isSupabase =
    hostname.endsWith(".supabase.co") ||
    hostname.endsWith(".pooler.supabase.com");

  const pool = new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    ...(isSupabase ? { ssl: { rejectUnauthorized: true } } : {}),
  });

  globalForLeads.toktrimLeadsPool = pool;
  return pool;
}

export async function insertLead(lead: LeadRequest): Promise<void> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  await getPool(connectionString).query(
    `INSERT INTO public.leads (
      email,
      company_name,
      lead_role,
      monthly_spend_band,
      report_id,
      annual_savings_label,
      report_url
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      lead.email,
      lead.companyName ?? null,
      lead.role ?? null,
      lead.monthlySpendBand ?? null,
      lead.reportId ?? null,
      lead.annualSavingsLabel ?? null,
      lead.reportUrl ?? null,
    ],
  );
}
