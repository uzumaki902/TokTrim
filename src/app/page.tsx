"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  WorkloadForm,
  type WorkloadFormHandle,
} from "@/components/WorkloadForm";
import {
  calculateWorkloadReport,
  type WorkloadLineInput,
} from "@/lib/cost-engine";
import {
  MAX_INTAKE_TEXT_LENGTH,
  parseAndValidateIntakeOutput,
} from "@/lib/intake-schema";

const USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

type IntakeFeedback = {
  kind: "success" | "error";
  message: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default function Home() {
  const formRef = useRef<WorkloadFormHandle>(null);
  const [submittedLines, setSubmittedLines] =
    useState<WorkloadLineInput[] | null>(null);
  const [intakeText, setIntakeText] = useState("");
  const [isParsingIntake, setIsParsingIntake] = useState(false);
  const [intakeFeedback, setIntakeFeedback] =
    useState<IntakeFeedback | null>(null);

  const report = useMemo(
    () =>
      submittedLines
        ? calculateWorkloadReport(submittedLines)
        : null,
    [submittedLines],
  );

  const handleIntakeSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIntakeFeedback(null);
    setIsParsingIntake(true);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: intakeText }),
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        setIntakeFeedback({
          kind: "error",
          message:
            "AI intake returned an unreadable response. You can still enter or edit the workload manually below.",
        });
        return;
      }

      if (!response.ok) {
        const errorMessage =
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "AI intake is unavailable.";
        const manualFallback =
          isRecord(payload) && payload.fallback === "manual";
        setIntakeFeedback({
          kind: "error",
          message: `${errorMessage}${manualFallback ? " You can still enter or edit the workload manually below." : ""}`,
        });
        return;
      }

      const responseText = JSON.stringify(payload);
      if (!responseText) {
        setIntakeFeedback({
          kind: "error",
          message:
            "AI intake returned invalid data. You can still enter or edit the workload manually below.",
        });
        return;
      }
      const parsed = parseAndValidateIntakeOutput(responseText);
      if (!parsed.ok) {
        setIntakeFeedback({
          kind: "error",
          message:
            "AI intake returned invalid workload data. You can still enter or edit the workload manually below.",
        });
        return;
      }

      if (!formRef.current) {
        setIntakeFeedback({
          kind: "error",
          message:
            "The workload form is not ready. You can still enter the workload manually below.",
        });
        return;
      }

      formRef.current.applyParsedLines(parsed.lines, "replace");
      setSubmittedLines(null);
      setIntakeFeedback({
        kind: "success",
        message:
          "Draft loaded below. Review or edit the values before calculating savings.",
      });
    } catch {
      setIntakeFeedback({
        kind: "error",
        message:
          "AI intake could not be reached. You can still enter or edit the workload manually below.",
      });
    } finally {
      setIsParsingIntake(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          TokTrim
        </h1>
      </header>

      <section
        aria-labelledby="plain-english-intake-heading"
        className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5 dark:border-zinc-800 dark:bg-zinc-950"
      >
        <h2
          id="plain-english-intake-heading"
          className="text-lg font-semibold text-zinc-950 dark:text-zinc-50"
        >
          Describe your workload
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Describe your LLM usage in plain English. TokTrim will draft workload
          inputs for you to review; savings are calculated only after you submit
          the form below.
        </p>
        <form onSubmit={handleIntakeSubmit} className="mt-4 space-y-3">
          <label
            htmlFor="intake-description"
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Workload description
          </label>
          <textarea
            id="intake-description"
            value={intakeText}
            maxLength={MAX_INTAKE_TEXT_LENGTH}
            onChange={(event) => {
              setIntakeText(event.target.value);
              setIntakeFeedback(null);
            }}
            placeholder="For example: We handle 40,000 support chats per month with about 2,000 input tokens and 400 output tokens each..."
            required
            rows={4}
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-300 dark:focus-visible:ring-zinc-300/20"
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {intakeText.length}/{MAX_INTAKE_TEXT_LENGTH} characters
            </p>
            <button
              type="submit"
              disabled={isParsingIntake || intakeText.trim().length === 0}
              className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {isParsingIntake ? "Parsing workload..." : "Draft from description"}
            </button>
          </div>
        </form>
        {intakeFeedback ? (
          <p
            role={intakeFeedback.kind === "error" ? "alert" : "status"}
            className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
              intakeFeedback.kind === "error"
                ? "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100"
                : "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-700/70 dark:bg-emerald-950/40 dark:text-emerald-100"
            }`}
          >
            {intakeFeedback.message}
          </p>
        ) : null}
      </section>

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
