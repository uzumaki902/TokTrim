CREATE TABLE IF NOT EXISTS public.report_snapshots (
  slug text PRIMARY KEY CHECK (slug ~ '^[A-Za-z0-9_-]{32}$'),
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.report_snapshots ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.report_snapshots FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS report_snapshots_created_at_idx
  ON public.report_snapshots (created_at DESC);
