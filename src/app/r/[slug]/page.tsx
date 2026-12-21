import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicReportSnapshot } from "@/lib/public-reports-db";
import type { PublicReportSnapshot } from "@/lib/public-report-schema";
import { PublicReportView } from "./PublicReportView";

type SharePageProps = {
  params: Promise<{ slug: string }>;
};

const REPORT_TITLE = "TokTrim shared workload estimate";
const REPORT_DESCRIPTION =
  "A shareable snapshot of LLM workload usage and deterministic cost estimates.";
const OG_IMAGE_ALT = "TokTrim LLM workload savings estimate";
const NO_INDEX_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: true,
  googleBot: {
    index: false,
    follow: true,
  },
};

const loadSnapshot = cache((slug: string) =>
  getPublicReportSnapshot(slug),
);

export async function generateMetadata({
  params,
}: SharePageProps): Promise<Metadata> {
  const { slug } = await params;

  try {
    const snapshot = await loadSnapshot(slug);
    if (snapshot) {
      return {
        title: REPORT_TITLE,
        description: REPORT_DESCRIPTION,
        robots: NO_INDEX_ROBOTS,
        openGraph: {
          type: "website",
          title: REPORT_TITLE,
          description: REPORT_DESCRIPTION,
          images: [
            {
              url: `/r/${slug}/opengraph-image`,
              width: 1200,
              height: 630,
              alt: OG_IMAGE_ALT,
            },
          ],
        },
        twitter: {
          card: "summary_large_image",
          title: REPORT_TITLE,
          description: REPORT_DESCRIPTION,
          images: [`/r/${slug}/opengraph-image`],
        },
      };
    }
  } catch {
    return {
      title: "Report unavailable | TokTrim",
      robots: NO_INDEX_ROBOTS,
    };
  }

  return {
    title: "Report not found | TokTrim",
    robots: NO_INDEX_ROBOTS,
  };
}

export default async function PublicSharePage({
  params,
}: SharePageProps) {
  const { slug } = await params;
  let snapshot: PublicReportSnapshot | null;

  try {
    snapshot = await loadSnapshot(slug);
  } catch {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <section className="rounded-3xl border border-line bg-surface p-7 shadow-sm sm:p-10">
          <p className="text-xs font-semibold tracking-[0.2em] text-brand uppercase">
            Shared report
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Report temporarily unavailable
          </h1>
          <p className="mt-3 max-w-xl leading-7 text-zinc-600 dark:text-zinc-300">
            We couldn’t load this report right now. Please try again later.
          </p>
        </section>
      </main>
    );
  }

  if (!snapshot) {
    notFound();
  }

  return <PublicReportView snapshot={snapshot} />;
}
