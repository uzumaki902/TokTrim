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
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <section className="rounded-3xl border border-line bg-surface p-7 shadow-sm sm:p-10">
      <p className="text-xs font-semibold tracking-[0.2em] text-brand uppercase">
        Shared report
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
        Report not found
      </h1>
      <p className="mt-3 max-w-xl leading-7 text-zinc-600 dark:text-zinc-300">
        This shared report does not exist or is no longer available.
      </p>
      <Link
        href="/?ref=shared-report"
        className="mt-6 inline-flex min-h-11 w-fit items-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        Calculate your own stack
      </Link>
      </section>
    </main>
  );
}
