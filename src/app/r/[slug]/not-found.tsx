import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Report not found | TokTrim",
  robots: {
    index: false,
    follow: true,
    googleBot: {
      index: false,
      follow: true,
    },
  },
};

export default function PublicReportNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-16">
      <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
        Report not found
      </h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        This shared report does not exist or is no longer available.
      </p>
      <Link
        href="/?ref=shared-report"
        className="mt-5 inline-flex w-fit rounded-lg bg-sky-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
      >
        Calculate your own stack
      </Link>
    </main>
  );
}
