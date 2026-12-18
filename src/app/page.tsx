"use client";

import { useMemo, useRef, useState } from "react";
import {
  WorkloadForm,
  type WorkloadFormHandle,
} from "@/components/WorkloadForm";
import {
  calculateWorkloadReport,
  type WorkloadLineInput,
} from "@/lib/cost-engine";

const USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default function Home() {
  const formRef = useRef<WorkloadFormHandle>(null);
  const [submittedLines, setSubmittedLines] =
    useState<WorkloadLineInput[] | null>(null);

  const report = useMemo(
    () =>
      submittedLines
        ? calculateWorkloadReport(submittedLines)
        : null,
    [submittedLines],
  );

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          TokTrim
        </h1>
      </header>

      <WorkloadForm
        ref={formRef}
        onSubmitWorkload={(engineLines) => setSubmittedLines(engineLines)}
      />

      <section
        aria-live="polite"
        aria-labelledby="savings-summary-heading"
        className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-950"
      >
        <h2
          id="savings-summary-heading"
          className="text-lg font-semibold text-zinc-950 dark:text-zinc-50"
        >
          Savings summary
        </h2>

        {report ? (
          <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
              <dt className="text-sm text-zinc-600 dark:text-zinc-400">
                Current monthly spend
              </dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {USD_FORMATTER.format(report.totals.currentMonthlyCost)}
              </dd>
            </div>
            <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
              <dt className="text-sm text-zinc-600 dark:text-zinc-400">
                Projected optimized monthly spend
              </dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {USD_FORMATTER.format(
                  report.totals.optimizedMonthlyCostWithMeterline,
                )}
              </dd>
            </div>
            <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
              <dt className="text-sm text-zinc-600 dark:text-zinc-400">
                Total savings
              </dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {USD_FORMATTER.format(report.totals.monthlySavingsWithMeterline)}
              </dd>
            </div>
            <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
              <dt className="text-sm text-zinc-600 dark:text-zinc-400">
                Line count
              </dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {report.lines.length}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            Submit your workload above to see savings.
          </p>
        )}
      </section>
    </main>
  );
}
