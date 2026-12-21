"use client";

import { useState, type FormEvent } from "react";
import {
  ALREADY_EFFICIENT_THRESHOLD_MONTHLY,
  type CostEngineReport,
  type WorkloadLineInput,
} from "@/lib/cost-engine";
import { SavingsLeverChart } from "./SavingsLeverChart";

const USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export interface WorkloadResultsProps {
  report: CostEngineReport | null;
  workloadLines?: WorkloadLineInput[] | null;
}

type ShareState =
  | { status: "idle" | "creating" }
  | { status: "ready" | "copied"; url: string }
  | { status: "copy-error"; url: string }
  | { status: "error"; message: string };

type LeadSubmissionState =
  | { status: "idle" }
  | { status: "submitting" }
  | { status: "success"; emailSent: boolean; note?: string }
  | {
      status: "error";
      kind: "validation" | "rate-limit" | "server";
      message: string;
    };

function ShareReportControls({
    workloadLines,
}: {
    workloadLines: WorkloadLineInput[];
}) {
    const [shareState, setShareState] = useState<ShareState>({
      status: "idle",
    });
    const shareUrl =
      shareState.status === "ready" ||
      shareState.status === "copied" ||
      shareState.status === "copy-error"
        ? shareState.url
        : null;

    async function createShareLink() {
      setShareState({ status: "creating" });

      try {
        const response = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lines: workloadLines }),
        });
        const responseBody: unknown = await response.json().catch(() => null);
        const slug =
          typeof responseBody === "object" &&
          responseBody !== null &&
          "slug" in responseBody &&
          typeof responseBody.slug === "string"
            ? responseBody.slug
            : null;

        if (
          response.status !== 201 ||
          !slug ||
          !/^[A-Za-z0-9_-]{32}$/.test(slug)
        ) {
          setShareState({
            status: "error",
            message: "We couldn’t create a share link. Please try again.",
          });
          return;
        }

        setShareState({
          status: "ready",
          url: new URL(`/r/${slug}`, window.location.origin).toString(),
        });
      } catch {
        setShareState({
          status: "error",
          message: "We couldn’t reach the server to create a share link.",
        });
      }
    }

    async function copyShareLink() {
      if (!shareUrl) return;

      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard access is unavailable.");
        }
        await navigator.clipboard.writeText(shareUrl);
        setShareState({ status: "copied", url: shareUrl });
      } catch {
        setShareState({ status: "copy-error", url: shareUrl });
      }
    }

    const shareIntent = shareUrl
      ? new URL("https://x.com/intent/post")
      : null;
    if (shareIntent && shareUrl) {
      shareIntent.searchParams.set(
        "text",
        "I created an LLM workload cost estimate with TokTrim.",
      );
      shareIntent.searchParams.set("url", shareUrl);
    }

    return (
      <section
        aria-labelledby="share-report-heading"
        className="mt-5 rounded-2xl border border-line bg-background p-4 sm:p-5"
      >
        <h3
          id="share-report-heading"
          className="font-semibold text-zinc-950 dark:text-zinc-50"
        >
          Share this report
        </h3>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          The public snapshot includes workload labels and usage estimates. Keep
          sensitive details out of labels; the share URL itself contains only an
          opaque ID.
        </p>
        {shareUrl ? (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="public-report-share-link">
              Share link
            </label>
            <input
              id="public-report-share-link"
              aria-label="Share link"
              readOnly
              value={shareUrl}
              className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-zinc-800 dark:text-zinc-200"
            />
            <button
              type="button"
              onClick={copyShareLink}
              className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              Copy share link
            </button>
            {shareIntent ? (
              <a
                href={shareIntent.toString()}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Share on X
              </a>
            ) : null}
          </div>
        ) : (
          <button
            type="button"
            disabled={shareState.status === "creating"}
            onClick={createShareLink}
            className="mt-3 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait disabled:bg-indigo-200 disabled:text-indigo-950 disabled:opacity-100 dark:disabled:bg-indigo-300"
          >
            {shareState.status === "creating"
              ? "Creating share link..."
              : "Create share link"}
          </button>
        )}
        {shareState.status === "creating" ? (
          <p role="status" className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Saving a public snapshot...
          </p>
        ) : null}
        {shareState.status === "copied" ? (
          <p role="status" className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">
            Share link copied.
          </p>
        ) : null}
        {shareState.status === "copy-error" ? (
          <p role="alert" className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            Copy is unavailable. Select and copy the share link above.
          </p>
        ) : null}
        {shareState.status === "error" ? (
          <p role="alert" className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200">
            {shareState.message}
          </p>
        ) : null}
      </section>
    );
}

function getAnnualSavingsLabel(report: CostEngineReport): string {
  const annualSavings = report.totals.annualSavingsWithMeterline;
  const amount = USD_FORMATTER.format(Math.abs(annualSavings));

  if (annualSavings < 0) {
    return `${amount} projected annual cost increase`;
  }
  return `${amount} estimated annual savings`;
}

function getReportUrl(): string | undefined {
  const url = new URL(window.location.href);
  url.hash = "";

  return url.searchParams.has("w") && url.href.length <= 2048
    ? url.href
    : undefined;
}

function PriceDropSignupShell({ report }: { report: CostEngineReport }) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState("");
  const [submission, setSubmission] = useState<LeadSubmissionState>({
    status: "idle",
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmission({ status: "submitting" });

    const reportUrl = getReportUrl();
    const payload = {
      email: email.trim(),
      companyName: companyName.trim() || undefined,
      role: role.trim() || undefined,
      monthlySpendBand: monthlySpendBand || undefined,
      annualSavingsLabel: getAnnualSavingsLabel(report),
      reportUrl,
    };

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const responseBody: unknown = await response.json().catch(() => null);

      if (
        response.status === 201 &&
        typeof responseBody === "object" &&
        responseBody !== null &&
        "ok" in responseBody &&
        responseBody.ok === true &&
        "emailSent" in responseBody &&
        typeof responseBody.emailSent === "boolean"
      ) {
        setSubmission({
          status: "success",
          emailSent: responseBody.emailSent,
          note:
            "note" in responseBody && typeof responseBody.note === "string"
              ? responseBody.note
              : undefined,
        });
        return;
      }

      if (response.status === 400) {
        setSubmission({
          status: "error",
          kind: "validation",
          message:
            typeof responseBody === "object" &&
            responseBody !== null &&
            "error" in responseBody &&
            typeof responseBody.error === "string"
              ? responseBody.error
              : "Check your email and optional details, then try again.",
        });
        return;
      }

      if (response.status === 429) {
        setSubmission({
          status: "error",
          kind: "rate-limit",
          message: "Too many submissions. Please wait a minute and try again.",
        });
        return;
      }

      setSubmission({
        status: "error",
        kind: "server",
        message: "We couldn’t save your details right now. Please try again.",
      });
    } catch {
      setSubmission({
        status: "error",
        kind: "server",
        message: "We couldn’t reach the server. Please try again.",
      });
    }
  }

  const isSubmitting = submission.status === "submitting";

  return (
    <details className="mt-4 rounded-2xl border border-line bg-background p-4 sm:p-5">
      <summary className="cursor-pointer font-semibold text-zinc-900 dark:text-zinc-100">
        Tell me when prices drop for my stack
      </summary>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Save your interest and receive this savings summary by email. Price-drop
        alerts are not active yet. If a shareable workload link is included, its
        values are visible in the URL and are not encrypted.
      </p>
      <form className="mt-3 space-y-3" onSubmit={handleSubmit}>
        <fieldset
          disabled={isSubmitting}
          className="grid gap-3 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <label
              htmlFor="price-drop-email"
              className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Email <span aria-hidden="true">*</span>
            </label>
            <input
              id="price-drop-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
          <div>
            <label
              htmlFor="price-drop-company"
              className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Company (optional)
            </label>
            <input
              id="price-drop-company"
              name="companyName"
              autoComplete="organization"
              maxLength={120}
              value={companyName}
              onChange={(event) => setCompanyName(event.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
          <div>
            <label
              htmlFor="price-drop-role"
              className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Role (optional)
            </label>
            <input
              id="price-drop-role"
              name="role"
              autoComplete="organization-title"
              maxLength={100}
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="price-drop-spend"
              className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Monthly LLM spend (optional)
            </label>
            <select
              id="price-drop-spend"
              name="monthlySpendBand"
              value={monthlySpendBand}
              onChange={(event) => setMonthlySpendBand(event.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              <option value="">Choose a range</option>
              <option value="Under $1,000/month">Under $1,000/month</option>
              <option value="$1,000-$5,000/month">$1,000-$5,000/month</option>
              <option value="$5,000-$20,000/month">$5,000-$20,000/month</option>
              <option value="Over $20,000/month">Over $20,000/month</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait disabled:bg-indigo-200 disabled:text-indigo-950 disabled:opacity-100 dark:disabled:bg-indigo-300"
            >
              {isSubmitting ? "Saving..." : "Save my details"}
            </button>
          </div>
        </fieldset>
      </form>

      {submission.status === "submitting" ? (
        <p role="status" className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          Saving your details...
        </p>
      ) : null}
      {submission.status === "success" ? (
        <p role="status" className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">
          {submission.emailSent
            ? "Your details are saved. The savings summary was sent by email."
            : submission.note ??
              "Your details are saved, but the summary email could not be sent."}
        </p>
      ) : null}
      {submission.status === "error" ? (
        <p
          role="alert"
          className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
            submission.kind === "validation"
              ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
              : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-200"
          }`}
        >
          {submission.message}
        </p>
      ) : null}
    </details>
  );
}

export function WorkloadResults({
  report,
  workloadLines,
}: WorkloadResultsProps) {
  const headingId = "savings-summary-heading";

  return (
    <section
      aria-live="polite"
      aria-labelledby={headingId}
      className="rounded-3xl border border-line bg-surface p-5 shadow-[0_18px_60px_-40px_rgba(27,30,67,0.2)] sm:p-8"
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
            <div className="rounded-2xl border border-line bg-background p-4 sm:p-5">
              <dt className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                Current monthly spend
              </dt>
              <dd className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
                {USD_FORMATTER.format(report.totals.currentMonthlyCost)}
              </dd>
            </div>
            <div className="rounded-2xl border border-line bg-background p-4 sm:p-5">
              <dt className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                Projected optimized monthly spend
              </dt>
              <dd className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
                {USD_FORMATTER.format(
                  report.totals.optimizedMonthlyCostWithMeterline,
                )}
              </dd>
            </div>
            <div className="rounded-2xl border border-line bg-background p-4 sm:p-5">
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

          {workloadLines && workloadLines.length > 0 ? (
            <ShareReportControls
              key={JSON.stringify(workloadLines)}
              workloadLines={workloadLines}
            />
          ) : null}

          <SavingsLeverChart levers={report.totals.levers} />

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
                  className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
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
                    <div className="rounded-xl bg-background p-3.5">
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
                    <div className="rounded-xl bg-background p-3.5">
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
                    <div className="rounded-xl bg-background p-3.5">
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
                            className="rounded-xl border border-line bg-background p-3.5"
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
                Ask Meterline about eligibility for the assumed flat 20%
                committed-capacity discount shown separately above. It is
                already included in projected spend and savings; availability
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
              <PriceDropSignupShell report={report} />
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
              <PriceDropSignupShell report={report} />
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
