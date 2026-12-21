CREATE TABLE IF NOT EXISTS public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (char_length(email) BETWEEN 1 AND 254),
  company_name text CHECK (
    company_name IS NULL OR char_length(company_name) <= 120
  ),
  lead_role text CHECK (lead_role IS NULL OR char_length(lead_role) <= 100),
  monthly_spend_band text CHECK (
    monthly_spend_band IS NULL OR char_length(monthly_spend_band) <= 60
  ),
  report_id text CHECK (report_id IS NULL OR char_length(report_id) <= 100),
  annual_savings_label text CHECK (
    annual_savings_label IS NULL OR char_length(annual_savings_label) <= 120
  ),
  report_url text CHECK (report_url IS NULL OR char_length(report_url) <= 2048),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.leads FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS leads_created_at_idx
  ON public.leads (created_at DESC);
