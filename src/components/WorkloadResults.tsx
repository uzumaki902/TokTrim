import {
  ALREADY_EFFICIENT_THRESHOLD_MONTHLY,
  type CostEngineReport,
} from "@/lib/cost-engine";

const USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export interface WorkloadResultsProps {
  report: CostEngineReport | null;
}

function PriceDropSignupShell() {
  return (
    <details className="mt-4 rounded-lg border border-zinc-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
      <summary className="cursor-pointer font-semibold text-zinc-900 dark:text-zinc-100">
        Tell me when prices drop for my stack
      </summary>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Price alerts are not connected yet. This preview does not collect or
        send contact details.
      </p>
      <form className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="price-drop-email">
          Email address
        </label>
        <input
          id="price-drop-email"
          type="email"
          disabled
          placeholder="Email signup coming soon"
          className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-100 px-3 py-2 text-sm text-zinc-500 disabled:cursor-not-allowed dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400"
        />
        <button
          type="button"
          disabled
          className="rounded-lg bg-zinc-300 px-4 py-2 text-sm font-medium text-zinc-600 disabled:cursor-not-allowed dark:bg-zinc-700 dark:text-zinc-300"
        >
          Notify me when available
        </button>
      </form>
    </details>
  );
}

export function WorkloadResults({ report }: WorkloadResultsProps) {
  const headingId = "savings-summary-heading";

  return (
    <section
      aria-live="polite"
      aria-labelledby={headingId}
      className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-6 dark:border-zinc-800 dark:bg-zinc-950"
    >
      <h2
        id={headingId}
        className="text-lg font-semibold text-zinc-950 dark:text-zinc-50"
      >
        Savings summary
      </h2>

      {report ? (
        <>
          <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900">
              <dt className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                Current monthly spend
              </dt>
              <dd className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
                {USD_FORMATTER.format(report.totals.currentMonthlyCost)}
              </dd>
            </div>
            <div className="rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900">
              <dt className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                Projected optimized monthly spend
              </dt>
              <dd className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
                {USD_FORMATTER.format(
                  report.totals.optimizedMonthlyCostWithMeterline,
                )}
              </dd>
            </div>
            <div className="rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900">
              <dt className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                {report.totals.annualSavingsWithMeterline < 0
                  ? "Projected annual cost increase"
                  : "Projected annual savings"}
              </dt>
              <dd className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
                {USD_FORMATTER.format(
                  Math.abs(report.totals.annualSavingsWithMeterline),
                )}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {report.totals.monthlySavingsWithMeterline < 0
              ? "Projected monthly cost increase: "
              : "Projected monthly savings: "}
            <span className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
              {USD_FORMATTER.format(
                Math.abs(report.totals.monthlySavingsWithMeterline),
              )}
            </span>
            <span className="ml-1 text-zinc-500 dark:text-zinc-400">
              across {report.lines.length}{" "}
              {report.lines.length === 1 ? "workload" : "workloads"}
            </span>
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Projected optimized spend includes the engine&apos;s modeled
            committed-capacity discount where applicable.
          </p>

          <section
            aria-labelledby="workload-breakdown-heading"
            className="mt-6 space-y-4"
          >
            <h3
              id="workload-breakdown-heading"
              className="text-base font-semibold text-zinc-950 dark:text-zinc-50"
            >
              Per-workload recommendations
            </h3>
            {report.lines.map((line, index) => {
              const isSameModel =
                line.currentModel.id === line.recommendedModel.id;
              const recommendation =
                line.qualityRequirement === "must stay frontier" &&
                !isSameModel
                  ? `To meet frontier quality, switch to ${line.recommendedModel.name}.`
                  : isSameModel
                    ? `Keep ${line.currentModel.name}.`
                    : `Switch to ${line.recommendedModel.name}.`;
              const savingsLabel =
                line.monthlySavingsWithMeterline > 0
                  ? "Projected monthly savings"
                  : line.monthlySavingsWithMeterline < 0
                    ? "Projected monthly cost increase"
                    : "No monthly savings projected";
              const lineHeadingId = `workload-result-${index + 1}`;

              return (
                <article
                  key={line.lineId}
                  aria-labelledby={lineHeadingId}
                  className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                >
                  <h4
                    id={lineHeadingId}
                    className="font-semibold text-zinc-950 dark:text-zinc-50"
                  >
                    {line.label}
                  </h4>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {line.taskType} · quality requirement:{" "}
                    {line.qualityRequirement}
                  </p>

                  <dl className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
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
                      <dd className="mt-2 text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                        {USD_FORMATTER.format(line.currentMonthlyCost)}/month
                      </dd>
                    </div>
                    <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
                      <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        Recommended change
                      </dt>
                      <dd className="mt-1 font-medium text-zinc-950 dark:text-zinc-50">
                        {recommendation}
                      </dd>
                      <dd className="text-sm text-zinc-600 dark:text-zinc-400">
                        {line.recommendedModel.providerName} ·{" "}
                        {line.recommendedModel.qualityTier}
                      </dd>
                      <dd className="mt-2 text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                        {USD_FORMATTER.format(
                          line.optimizedMonthlyCostWithMeterline,
                        )}
                        /month projected
                      </dd>
                    </div>
                    <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
                      <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        {savingsLabel}
                      </dt>
                      <dd className="mt-1 text-xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                        {USD_FORMATTER.format(
                          Math.abs(line.monthlySavingsWithMeterline),
                        )}
                        /month
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300">
                    <span className="font-medium">Why: </span>
                    {line.reason}
                  </p>

                  <div className="mt-4">
                    <h5 className="font-medium text-zinc-900 dark:text-zinc-100">
                      Top qualifying model options
                    </h5>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Monthly list-price estimates before caching, batching,
                      routing, or committed-capacity discounts.
                    </p>
                    {line.topThreeOptions.length > 0 ? (
                      <ul className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-3">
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
                    ) : (
                      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                        No qualifying model options are available for this
                        requirement.
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </section>

          {report.shouldSurfaceMeterline ? (
            <aside className="mt-5 rounded-xl border border-emerald-400 bg-emerald-50 p-4 dark:border-emerald-700 dark:bg-emerald-950/40">
              <h3 className="text-base font-semibold text-emerald-950 dark:text-emerald-100">
                Explore Meterline for committed-capacity savings
              </h3>
              <p className="mt-1 text-sm text-emerald-900 dark:text-emerald-200">
                The report attributes{" "}
                <strong className="tabular-nums">
                  {USD_FORMATTER.format(
                    report.totals.levers.committedCapacity,
                  )}
                  /month
                </strong>{" "}
                to the assumed flat 20% committed-capacity discount. This
                estimate is already included in the projected spend and
                savings above. Ask Meterline about eligibility; availability
                and terms are not guaranteed.
              </p>
            </aside>
          ) : report.status === "higher-cost-required" ? (
            <aside className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/40">
              <h3 className="font-semibold text-amber-950 dark:text-amber-100">
                No savings are projected at this quality requirement
              </h3>
              <p className="mt-1 text-sm text-amber-900 dark:text-amber-200">
                Meeting your selected quality floor is projected to increase
                monthly cost. TokTrim is not presenting that increase as
                savings.
              </p>
              <PriceDropSignupShell />
            </aside>
          ) : report.status === "already-efficient" ||
            report.totals.monthlySavingsWithMeterline <
              ALREADY_EFFICIENT_THRESHOLD_MONTHLY ? (
            <aside className="mt-5 rounded-xl border border-sky-300 bg-sky-50 p-4 dark:border-sky-700 dark:bg-sky-950/40">
              <h3 className="font-semibold text-sky-950 dark:text-sky-100">
                This workload is already efficient at current prices
              </h3>
              <p className="mt-1 text-sm text-sky-900 dark:text-sky-200">
                Estimated savings are under{" "}
                {USD_FORMATTER.format(ALREADY_EFFICIENT_THRESHOLD_MONTHLY)}
                /month. No larger savings are claimed.
              </p>
              <PriceDropSignupShell />
            </aside>
          ) : null}
        </>
      ) : (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          Submit your workload above to see savings.
        </p>
      )}
    </section>
  );
}
