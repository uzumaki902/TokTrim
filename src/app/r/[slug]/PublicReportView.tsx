import Link from "next/link";
import type { PublicReportSnapshot } from "@/lib/public-report-schema";

const USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const NUMBER_FORMATTER = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 3,
});

function getSavingsLabel(value: number, period: "month" | "year"): string {
  if (value < 0) {
    return `Projected ${period}ly cost increase`;
  }
  return `Projected ${period}ly savings`;
}

export function PublicReportView({
  snapshot,
}: {
  snapshot: PublicReportSnapshot;
}) {
  const { report } = snapshot;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <header className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950 sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
          TokTrim · Shared report
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
          LLM workload cost estimate
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          A snapshot of workload usage and deterministic cost estimates. Values
          are estimates based on the saved inputs and pricing assumptions.
        </p>
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-500">
          Created{" "}
          <time dateTime={snapshot.createdAt}>
            {new Date(snapshot.createdAt).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            })}
          </time>
        </p>
      </header>

      <section
        aria-label="Report totals"
        className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[
          ["Current monthly spend", report.totals.currentMonthlyCost],
          [
            "Optimized monthly spend",
            report.totals.optimizedMonthlyCostWithMeterline,
          ],
          [
            getSavingsLabel(report.totals.monthlySavingsWithMeterline, "month"),
            Math.abs(report.totals.monthlySavingsWithMeterline),
          ],
          [
            getSavingsLabel(report.totals.annualSavingsWithMeterline, "year"),
            Math.abs(report.totals.annualSavingsWithMeterline),
          ],
        ].map(([label, amount]) => (
          <div
            key={label}
            className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{label}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
              {USD_FORMATTER.format(Number(amount))}
            </p>
          </div>
        ))}
      </section>

      <section
        aria-labelledby="share-report-lines"
        className="mt-8 space-y-4"
      >
        <h2
          id="share-report-lines"
          className="text-xl font-semibold text-zinc-950 dark:text-zinc-50"
        >
          Workload breakdown
        </h2>
        {report.lines.map((line) => (
          <article
            key={line.lineId}
            className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                  {line.label}
                </h3>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  {line.taskType} · quality requirement:{" "}
                  {line.qualityRequirement}
                </p>
              </div>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {NUMBER_FORMATTER.format(line.workload.requestsPerMonth)}{" "}
                requests/month
              </p>
            </div>

            <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
              Average per request:{" "}
              {NUMBER_FORMATTER.format(line.workload.avgInputTokens)} input
              tokens ·{" "}
              {NUMBER_FORMATTER.format(line.workload.avgOutputTokens)} output
              tokens
            </p>

            <dl className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
                <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  Current model
                </dt>
                <dd className="mt-1 font-medium text-zinc-950 dark:text-zinc-50">
                  {line.currentModel.name}
                </dd>
                <dd className="text-sm text-zinc-600 dark:text-zinc-400">
                  {line.currentModel.providerName} ·{" "}
                  {line.currentModel.qualityTier}
                </dd>
                <dd className="mt-2 font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {USD_FORMATTER.format(line.currentMonthlyCost)}/month
                </dd>
              </div>
              <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
                <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  Recommended model
                </dt>
                <dd className="mt-1 font-medium text-zinc-950 dark:text-zinc-50">
                  {line.recommendedModel.name}
                </dd>
                <dd className="text-sm text-zinc-600 dark:text-zinc-400">
                  {line.recommendedModel.providerName} ·{" "}
                  {line.recommendedModel.qualityTier}
                </dd>
                <dd className="mt-2 font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {USD_FORMATTER.format(
                    line.optimizedMonthlyCostWithMeterline,
                  )}
                  /month projected
                </dd>
              </div>
              <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
                <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  {getSavingsLabel(line.monthlySavingsWithMeterline, "month")}
                </dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {USD_FORMATTER.format(
                    Math.abs(line.monthlySavingsWithMeterline),
                  )}
                  /month
                </dd>
              </div>
            </dl>

            <p className="mt-3 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
              {line.reason}
            </p>

            <details className="mt-4">
              <summary className="cursor-pointer text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Savings levers and model options
              </summary>
              <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {Object.entries(line.levers).map(([lever, amount]) => (
                  <div
                    key={lever}
                    className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900"
                  >
                    <dt className="text-xs capitalize text-zinc-600 dark:text-zinc-400">
                      {lever === "committedCapacity"
                        ? "Committed capacity"
                        : lever}
                    </dt>
                    <dd className="mt-1 font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                      {USD_FORMATTER.format(amount)}
                    </dd>
                  </div>
                ))}
              </dl>
              {line.topThreeOptions.length > 0 ? (
                <ul className="mt-3 grid gap-2 md:grid-cols-3">
                  {line.topThreeOptions.map((option) => (
                    <li
                      key={option.modelId}
                      className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
                    >
                      <p className="font-medium text-zinc-950 dark:text-zinc-50">
                        {option.modelName}
                      </p>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400">
                        {option.providerName} · {option.qualityTier}
                      </p>
                      <p className="mt-2 text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                        {USD_FORMATTER.format(option.monthlyCost)}/month
                      </p>
                      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                        {option.tradeoffNote}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </details>
          </article>
        ))}
      </section>

      <aside className="mt-8 rounded-2xl bg-sky-950 p-6 text-white sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-sky-200">
          Your turn
        </p>
        <h2 className="mt-2 text-2xl font-semibold">
          See what your own stack could save
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-sky-100">
          Add your models and usage to get a deterministic estimate for your
          workload.
        </p>
        <Link
          href="/?ref=shared-report"
          className="mt-5 inline-flex rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-sky-950 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Calculate your own stack
        </Link>
      </aside>
    </main>
  );
}
