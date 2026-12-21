import "server-only";

import type { LeadRequest } from "@/lib/lead-schema";
import { getPostgresPool } from "@/lib/postgres";

export async function insertLead(lead: LeadRequest): Promise<void> {
  await getPostgresPool().query(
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
