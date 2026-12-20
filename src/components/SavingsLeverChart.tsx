import type { LeverBreakdown } from "@/lib/cost-engine";

const USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const LEVER_ROWS = [
  { key: "downgrade", label: "Model change (downgrade or upgrade)" },
  { key: "routing", label: "Intelligent routing" },
  { key: "caching", label: "Prompt caching" },
  { key: "batch", label: "Batch processing" },
] as const satisfies ReadonlyArray<{
  key: keyof Omit<LeverBreakdown, "committedCapacity">;
  label: string;
}>;

function formatImpact(value: number): string {
  if (value > 0) return `${USD_FORMATTER.format(value)}/month saved`;
  if (value < 0) return `${USD_FORMATTER.format(Math.abs(value))}/month added cost`;
  return `${USD_FORMATTER.format(0)}/month · no change`;
}

export interface SavingsLeverChartProps {
  levers: LeverBreakdown;
}

export function SavingsLeverChart({ levers }: SavingsLeverChartProps) {
  const maxMagnitude = Math.max(
    ...LEVER_ROWS.map(({ key }) => Math.abs(levers[key])),
    0,
  );

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(16rem,0.8fr)]"
    >
      <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-950">
        <h3
          id="lever-chart-heading"
          className="text-base font-semibold text-zinc-950 dark:text-zinc-50"
        >
          Savings contribution by lever
        </h3>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Sequential monthly impact before Meterline. Bar length compares
          absolute impact; savings and added costs are labeled separately.
        </p>

        <ul className="mt-5 space-y-4">
          {LEVER_ROWS.map(({ key, label }) => {
            const value = levers[key];
            const magnitude = Math.abs(value);
            const width =
              maxMagnitude === 0 ? 0 : (magnitude / maxMagnitude) * 100;
            const barColor =
              value > 0
                ? "bg-emerald-500"
                : value < 0
                  ? "bg-rose-500"
                  : "bg-zinc-300 dark:bg-zinc-700";

            return (
              <li
                key={key}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2"
              >
                <span className="min-w-0 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  {label}
                </span>
                <span
                  className={`text-right text-sm font-semibold tabular-nums ${
                    value < 0
                      ? "text-rose-700 dark:text-rose-300"
                      : "text-zinc-900 dark:text-zinc-100"
                  }`}
                >
                  {formatImpact(value)}
                </span>
                <div
                  aria-hidden="true"
                  className="col-span-2 h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
                >
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${width}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <aside
        aria-labelledby="meterline-lever-heading"
        className="rounded-xl border border-violet-300 bg-violet-50 p-4 shadow-sm sm:p-6 dark:border-violet-800 dark:bg-violet-950/40"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-violet-800 dark:text-violet-300">
          Shown separately
        </p>
        <h3
          id="meterline-lever-heading"
          className="mt-1 text-base font-semibold text-violet-950 dark:text-violet-100"
        >
          Meterline committed capacity
        </h3>
        <p className="mt-3 text-2xl font-semibold tabular-nums text-violet-950 dark:text-violet-100">
          {USD_FORMATTER.format(levers.committedCapacity)}
          <span className="ml-1 text-sm font-medium">/month</span>
        </p>
        <p className="mt-3 text-sm leading-6 text-violet-900 dark:text-violet-200">
          {levers.committedCapacity > 0
            ? "Assumed flat 20% off the remaining spend. "
            : "No committed-capacity savings are modeled for this report. "}
          This amount is not part of the four bars; it is already included in
          the optimized spend and overall savings above. Do not add it again.
        </p>
      </aside>
    </section>
  );
}
