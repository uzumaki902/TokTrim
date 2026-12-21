"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import {
  WorkloadForm,
  type WorkloadFormHandle,
} from "@/components/WorkloadForm";
import { WorkloadResults } from "@/components/WorkloadResults";
import {
  calculateWorkloadReport,
  type WorkloadLineInput,
} from "@/lib/cost-engine";
import {
  MAX_INTAKE_TEXT_LENGTH,
  parseAndValidateIntakeOutput,
} from "@/lib/intake-schema";

type IntakeFeedback = {
  kind: "success" | "error";
  message: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getSafeIntakeErrorMessage(payload: unknown): string {
  const code = isRecord(payload) ? payload.code : undefined;
  switch (code) {
    case "AI_DISABLED":
      return "AI intake is disabled or not configured.";
    case "AI_TIMEOUT":
      return "AI intake timed out.";
    case "AI_UNAVAILABLE":
      return "AI intake could not reach the service.";
    case "AI_PROVIDER_ERROR":
      return "The AI service could not process this workload.";
    case "INVALID_AI_RESPONSE":
    case "INVALID_AI_OUTPUT":
      return "The AI service returned workload data that could not be validated.";
    case "RATE_LIMITED":
      return "AI intake is temporarily rate-limited. Please try again later.";
    case "DAILY_SPEND_CAP_REACHED":
      return "AI intake has reached its daily spending limit.";
    case "SPEND_LEDGER_UNAVAILABLE":
    case "GUARDRAILS_UNAVAILABLE":
      return "AI intake safety limits are temporarily unavailable.";
    case "MODEL_PRICING_UNAVAILABLE":
      return "AI intake is unavailable for the configured model.";
    case "INVALID_REQUEST":
      return "The workload description could not be submitted.";
    default:
      return "AI intake is temporarily unavailable.";
  }
}

function manualFallbackMessage(message: string): string {
  return `${message} Your existing workload has not been changed. You can continue editing it manually below.`;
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
          message: manualFallbackMessage(
            "AI intake returned an unreadable response.",
          ),
        });
        return;
      }

      if (!response.ok) {
        setIntakeFeedback({
          kind: "error",
          message: manualFallbackMessage(
            getSafeIntakeErrorMessage(payload),
          ),
        });
        return;
      }

      const responseText = JSON.stringify(payload);
      if (!responseText) {
        setIntakeFeedback({
          kind: "error",
          message: manualFallbackMessage(
            "AI intake returned invalid data.",
          ),
        });
        return;
      }
      const parsed = parseAndValidateIntakeOutput(responseText);
      if (!parsed.ok) {
        setIntakeFeedback({
          kind: "error",
          message: manualFallbackMessage(
            "AI intake returned workload data that could not be validated.",
          ),
        });
        return;
      }

      if (!formRef.current) {
        setIntakeFeedback({
          kind: "error",
          message: manualFallbackMessage(
            "The workload form is not ready.",
          ),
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
        message: manualFallbackMessage(
          "AI intake could not be reached.",
        ),
      });
    } finally {
      setIsParsingIntake(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex items-center justify-between border-b border-line pb-5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-xl bg-brand text-lg font-bold text-white shadow-sm"
          >
            T
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              TokTrim
            </h1>
            <p className="text-[10px] font-semibold tracking-[0.2em] text-zinc-500 uppercase dark:text-zinc-400">
              LLM cost clarity
            </p>
          </div>
        </div>
        <p className="hidden rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-zinc-600 sm:block dark:text-zinc-300">
          Usage in. Clearer costs out.
        </p>
      </header>

      <section
        aria-labelledby="plain-english-intake-heading"
        className="rounded-3xl border border-line bg-surface p-5 shadow-[0_18px_60px_-40px_rgba(27,30,67,0.28)] sm:p-9 lg:p-11"
      >
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold tracking-[0.22em] text-brand uppercase">
            Plain-English workload intake
          </p>
          <h2
            id="plain-english-intake-heading"
            className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-foreground sm:text-5xl"
          >
            Describe your workload
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-zinc-600 sm:text-base sm:leading-7 dark:text-zinc-300">
            Describe your LLM usage in plain English. TokTrim will draft
            workload inputs for you to review; savings are calculated only
            after you submit the form below.
          </p>
        </div>
        <form
          onSubmit={handleIntakeSubmit}
          className="mx-auto mt-8 max-w-3xl space-y-3"
        >
          <label
            htmlFor="intake-description"
            className="block text-sm font-semibold text-zinc-800 dark:text-zinc-200"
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
            className="w-full resize-y rounded-2xl border border-line bg-background px-4 py-3 text-sm leading-6 text-foreground placeholder:text-zinc-400 focus:border-brand focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/15 dark:placeholder:text-zinc-500"
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              {intakeText.length}/{MAX_INTAKE_TEXT_LENGTH} characters
            </p>
            <button
              type="submit"
              disabled={isParsingIntake || intakeText.trim().length === 0}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:bg-indigo-200 disabled:text-indigo-950 disabled:opacity-100 dark:disabled:bg-indigo-300"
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
                ? "border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100"
                : "border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-950 dark:border-emerald-700/70 dark:bg-emerald-950/40 dark:text-emerald-100"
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

      <WorkloadResults report={report} workloadLines={submittedLines} />
    </main>
  );
}
