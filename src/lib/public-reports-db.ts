import "server-only";

import { nanoid } from "nanoid";
import { z } from "zod";
import { getPostgresPool } from "@/lib/postgres";
import {
  PUBLIC_REPORT_SLUG_LENGTH,
  PUBLIC_REPORT_SLUG_PATTERN,
  publicReportContentSchema,
  publicReportSnapshotSchema,
  type PublicReportContent,
  type PublicReportSnapshot,
} from "@/lib/public-report-schema";

const storedReportRowSchema = z.object({
  snapshot: z.unknown(),
  created_at: z.union([z.date(), z.string()]),
});

export async function publicReportSnapshotExists(
  slug: string,
): Promise<boolean> {
  if (!PUBLIC_REPORT_SLUG_PATTERN.test(slug)) {
    return false;
  }

  const result = await getPostgresPool().query(
    `SELECT 1
     FROM public.report_snapshots
     WHERE slug = $1`,
    [slug],
  );
  return result.rows.length > 0;
}

export async function createPublicReportSnapshot(
  report: PublicReportContent,
): Promise<PublicReportSnapshot> {
  const safeReport = publicReportContentSchema.parse(report);
  const slug = nanoid(PUBLIC_REPORT_SLUG_LENGTH);
  const result = await getPostgresPool().query(
    `INSERT INTO public.report_snapshots (slug, snapshot)
     VALUES ($1, $2::jsonb)
     RETURNING created_at`,
    [slug, JSON.stringify(safeReport)],
  );
  const row = storedReportRowSchema
    .pick({ created_at: true })
    .safeParse(result.rows[0]);

  if (!row.success) {
    throw new Error("Report snapshot insert did not return a creation time.");
  }

  return publicReportSnapshotSchema.parse({
    version: 1,
    slug,
    createdAt: new Date(row.data.created_at).toISOString(),
    report: safeReport,
  });
}

export async function getPublicReportSnapshot(
  slug: string,
): Promise<PublicReportSnapshot | null> {
  if (!PUBLIC_REPORT_SLUG_PATTERN.test(slug)) {
    return null;
  }

  const result = await getPostgresPool().query(
    `SELECT snapshot, created_at
     FROM public.report_snapshots
     WHERE slug = $1`,
    [slug],
  );
  if (result.rows.length === 0) {
    return null;
  }

  const row = storedReportRowSchema.parse(result.rows[0]);
  const storedSnapshot =
    typeof row.snapshot === "string"
      ? JSON.parse(row.snapshot)
      : row.snapshot;
  const report = publicReportContentSchema.parse(storedSnapshot);

  return publicReportSnapshotSchema.parse({
    version: 1,
    slug,
    createdAt: new Date(row.created_at).toISOString(),
    report,
  });
}
