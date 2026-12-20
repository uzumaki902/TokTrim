"use client";

import {
  forwardRef,
  useCallback,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useWorkloadPersistence } from "@/hooks/useWorkloadPersistence";
import {
  PROVIDERS,
  type ProviderId,
  getModelPricing,
} from "@/lib/pricing";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type QualityRequirement,
  type TaskType,
} from "@/lib/tiers";
import type { ParsedIntakeLine } from "@/lib/intake-schema";
import {
  INFERABLE_WORKLOAD_FIELDS,
  type WorkloadFormLine,
  type InferredWorkloadField,
  getDefaultModelForProvider,
  getModelsForProvider,
  normalizeNumericInput,
  normalizeSharePercent,
  resolveModelForProvider,
  sanitizeWorkloadLine,
  toEngineWorkloadLines,
  type NumericWorkloadField,
} from "@/lib/workload-form";

const REQUEST_PRESETS: ReadonlyArray<{ label: string; value: number }> = [
  { label: "40k", value: 40_000 },
  { label: "200k", value: 200_000 },
  { label: "1M", value: 1_000_000 },
];

const PROVIDER_LIST = Object.values(PROVIDERS);

type NumericDraftKey = NumericWorkloadField;
type ShareFieldKey = "repeatedPrefixShare" | "batchShare";
type LineNumericDrafts = Partial<Record<NumericDraftKey, string>>;
type LineNoticeKey = NumericDraftKey | ShareFieldKey;
type LineNotices = Partial<Record<LineNoticeKey, string>>;

const NUMERIC_FIELD_IDS: Record<NumericDraftKey, string> = {
  requestsPerMonth: "requests",
  avgInputTokens: "input-tokens",
  avgOutputTokens: "output-tokens",
};

export interface WorkloadFormHandle {
  applyParsedLines: (
    parsed: ParsedIntakeLine[],
    mode: "replace" | "merge",
  ) => void;
}

export interface WorkloadFormProps {
  onSubmitWorkload: (lines: ReturnType<typeof toEngineWorkloadLines>) => void;
}

function createUniqueLineId(
  existingIds: Set<string>,
  counterRef: { current: number },
): string {
  let candidate = `line-${Date.now().toString(36)}-${counterRef.current}`;
  counterRef.current += 1;
  while (existingIds.has(candidate)) {
    candidate = `line-${Date.now().toString(36)}-${counterRef.current}`;
    counterRef.current += 1;
  }
  existingIds.add(candidate);
  return candidate;
}

/**
 * Interactive workload configuration form backed by URL and `localStorage`
 * persistence, exposing an imperative ref for plain-English intake imports.
 */
export const WorkloadForm = forwardRef<WorkloadFormHandle, WorkloadFormProps>(
  function WorkloadForm({ onSubmitWorkload }, ref) {
    const formInstanceId = useId();
    const {
      lines,
      setLines,
      isHydrated,
      persistenceStatus,
      resetToDefaults,
    } = useWorkloadPersistence();
    const [numericDrafts, setNumericDrafts] = useState<
      Record<string, LineNumericDrafts>
    >({});
    const [clampNotices, setClampNotices] = useState<
      Record<string, LineNotices>
    >({});
    const [showValidationErrors, setShowValidationErrors] = useState(false);
    const idCounterRef = useRef(1);

    const persistenceNotice =
      !persistenceStatus.localStorageAvailable &&
      !persistenceStatus.urlAvailable
        ? "Automatic saving is unavailable. Workload may appear in ?w= in the address bar; URL data is visible, not encrypted."
        : !persistenceStatus.localStorageAvailable
          ? "Browser storage is unavailable. Changes are reflected in ?w= in the address bar; URL data is visible, not encrypted."
          : !persistenceStatus.urlAvailable
            ? "Shareable URL updates are unavailable. Workload may still save in this browser; any ?w= data is visible, not encrypted."
            : null;

    const clearLineDraftField = useCallback(
      (lineId: string, field: NumericDraftKey) => {
        setNumericDrafts((prev) => {
          const lineDraft = prev[lineId];
          if (!lineDraft || !(field in lineDraft)) return prev;
          const restLineDraft: LineNumericDrafts = { ...lineDraft };
          delete restLineDraft[field];
          const next = { ...prev };
          if (Object.keys(restLineDraft).length === 0) {
            delete next[lineId];
          } else {
            next[lineId] = restLineDraft;
          }
          return next;
        });
      },
      [],
    );

    const setLineNotice = useCallback(
      (lineId: string, field: LineNoticeKey, notice: string | null) => {
        setClampNotices((prev) => {
          const current = prev[lineId];
          if (!notice && (!current || !(field in current))) return prev;
          const nextLine: LineNotices = { ...current };
          if (notice) nextLine[field] = notice;
          else delete nextLine[field];
          const next = { ...prev };
          if (Object.keys(nextLine).length === 0) delete next[lineId];
          else next[lineId] = nextLine;
          return next;
        });
      },
      [],
    );

    useImperativeHandle(
      ref,
      () => ({
        applyParsedLines(parsed, mode) {
          if (parsed.length === 0) return;

          setNumericDrafts({});
          setClampNotices({});
          setShowValidationErrors(false);
          setLines((prev) => {
            const usedIds = new Set<string>(
              mode === "merge" ? prev.map((line) => line.id) : [],
            );
            const sanitizedIncoming = parsed.map((item) => {
              const fallbackId = createUniqueLineId(usedIds, idCounterRef);
              const candidate = sanitizeWorkloadLine(item, fallbackId);
              if (usedIds.has(candidate.id)) {
                return { ...candidate, id: fallbackId };
              }
              usedIds.add(candidate.id);
              return candidate;
            });
            return mode === "merge"
              ? [...prev, ...sanitizedIncoming]
              : sanitizedIncoming;
          });
        },
      }),
      [setLines],
    );

    const updateLine = useCallback(
      (lineId: string, updater: (line: WorkloadFormLine) => WorkloadFormLine) => {
        setLines((prev) =>
          prev.map((line) => {
            if (line.id !== lineId) return line;
            const updated = updater(line);
            if (!line.inferredFields?.length) return updated;

            const changedFields = INFERABLE_WORKLOAD_FIELDS.filter(
              (field) => line[field] !== updated[field],
            );
            if (changedFields.length === 0) return updated;

            const inferredFields = updated.inferredFields?.filter(
              (field) => !changedFields.includes(field),
            );
            return {
              ...updated,
              inferredFields:
                inferredFields && inferredFields.length > 0
                  ? inferredFields
                  : undefined,
            };
          }),
        );
      },
      [setLines],
    );

    const clearInferredField = useCallback(
      (lineId: string, field: InferredWorkloadField) => {
        updateLine(lineId, (line) => {
          if (!line.inferredFields?.includes(field)) return line;
          const inferredFields = line.inferredFields.filter(
            (inferredField) => inferredField !== field,
          );
          return {
            ...line,
            inferredFields:
              inferredFields.length > 0 ? inferredFields : undefined,
          };
        });
      },
      [updateLine],
    );

    const handleAddLine = useCallback(() => {
      setLines((prev) => {
        const existingIds = new Set(prev.map((line) => line.id));
        const id = createUniqueLineId(existingIds, idCounterRef);
        const nextLine = sanitizeWorkloadLine(
          {
            id,
            label: `Workload line ${prev.length + 1}`,
          },
          id,
        );
        return [...prev, nextLine];
      });
    }, [setLines]);

    const handleDuplicateLine = useCallback(
      (lineId: string) => {
        setLines((prev) => {
          const sourceIndex = prev.findIndex((line) => line.id === lineId);
          if (sourceIndex === -1) return prev;
          const source = prev[sourceIndex];
          const existingIds = new Set(prev.map((line) => line.id));
          const copyId = createUniqueLineId(existingIds, idCounterRef);
          const duplicated = sanitizeWorkloadLine(
            {
              ...source,
              id: copyId,
              label: `${source.label} (copy)`.slice(0, 120),
            },
            copyId,
          );
          return [
            ...prev.slice(0, sourceIndex + 1),
            duplicated,
            ...prev.slice(sourceIndex + 1),
          ];
        });
      },
      [setLines],
    );

    const handleRemoveLine = useCallback(
      (lineId: string) => {
        setNumericDrafts((prev) => {
          if (!(lineId in prev)) return prev;
          const next = { ...prev };
          delete next[lineId];
          return next;
        });
        setClampNotices((prev) => {
          if (!(lineId in prev)) return prev;
          const next = { ...prev };
          delete next[lineId];
          return next;
        });
        setLines((prev) => {
          if (prev.length <= 1) return prev;
          return prev.filter((line) => line.id !== lineId);
        });
      },
      [setLines],
    );

    const handleReset = useCallback(() => {
      setNumericDrafts({});
      setClampNotices({});
      setShowValidationErrors(false);
      resetToDefaults();
    }, [resetToDefaults]);

    const handleNumericInputChange = useCallback(
      (
        lineId: string,
        field: NumericDraftKey,
        rawValue: string,
      ) => {
        setNumericDrafts((prev) => ({
          ...prev,
          [lineId]: {
            ...prev[lineId],
            [field]: rawValue,
          },
        }));

        const result = normalizeNumericInput(rawValue, field);
        setLineNotice(lineId, field, result.notice);
        if (result.error || result.value === null) {
          clearInferredField(lineId, field);
          return;
        }
        const normalizedValue = result.value;

        updateLine(lineId, (line) => ({
          ...line,
          [field]: normalizedValue,
        }));
      },
      [clearInferredField, setLineNotice, updateLine],
    );

    const handleNumericBlur = useCallback(
      (lineId: string, field: NumericDraftKey) => {
        const rawValue = numericDrafts[lineId]?.[field];
        if (rawValue === undefined) return;

        const result = normalizeNumericInput(rawValue, field);
        if (result.error || result.value === null) {
          setShowValidationErrors(true);
          return;
        }
        const normalizedValue = result.value;

        updateLine(lineId, (line) => ({
          ...line,
          [field]: normalizedValue,
        }));
        clearLineDraftField(lineId, field);
        setLineNotice(lineId, field, result.notice);
      },
      [
        clearLineDraftField,
        numericDrafts,
        setLineNotice,
        updateLine,
      ],
    );

    const handleSharePercentChange = useCallback(
      (
        lineId: string,
        field: ShareFieldKey,
        rawValue: string,
      ) => {
        const result = normalizeSharePercent(rawValue);
        setLineNotice(lineId, field, result.notice);
        updateLine(lineId, (line) => ({
          ...line,
          [field]: result.value / 100,
        }));
      },
      [setLineNotice, updateLine],
    );

    const handleSubmit = useCallback(
      (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const normalizedLines: WorkloadFormLine[] = [];
        const invalidFields: Array<{
          lineId: string;
          field: NumericDraftKey;
        }> = [];

        for (const line of lines) {
          const drafts = numericDrafts[line.id];
          const normalizedValues: Partial<
            Record<NumericDraftKey, number>
          > = {};
          for (const field of Object.keys(
            NUMERIC_FIELD_IDS,
          ) as NumericDraftKey[]) {
            const result = normalizeNumericInput(
              drafts?.[field] ?? line[field],
              field,
            );
            setLineNotice(line.id, field, result.notice);
            if (result.error || result.value === null) {
              invalidFields.push({ lineId: line.id, field });
              continue;
            }
            normalizedValues[field] = result.value;
          }
          normalizedLines.push({ ...line, ...normalizedValues });
        }

        if (invalidFields.length > 0) {
          setShowValidationErrors(true);
          const [invalidField] = invalidFields;
          const targetId = `${formInstanceId}-${invalidField.lineId}-${NUMERIC_FIELD_IDS[invalidField.field]}`;
          requestAnimationFrame(() => {
            const target = document.getElementById(targetId);
            target?.focus({ preventScroll: true });
            target?.scrollIntoView({ behavior: "smooth", block: "center" });
          });
          return;
        }

        setShowValidationErrors(false);
        setLines(normalizedLines);
        setNumericDrafts({});
        onSubmitWorkload(toEngineWorkloadLines(normalizedLines));
      },
      [
        formInstanceId,
        lines,
        numericDrafts,
        onSubmitWorkload,
        setLineNotice,
        setLines,
      ],
    );

    return (
      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Top toolbar */}
        <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleAddLine}
              className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 dark:focus-visible:outline-zinc-100"
            >
              Add line
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus-visible:outline-zinc-300"
            >
              Reset to defaults
            </button>
          </div>

          <div
            aria-live="polite"
            className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400"
          >
            <div>
              <span className="font-medium text-zinc-900 tabular-nums dark:text-zinc-100">
                {lines.length}
              </span>{" "}
              {lines.length === 1 ? "workload line" : "workload lines"}
            </div>
          </div>
        </div>

        {isHydrated && persistenceNotice ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100"
          >
            {persistenceNotice}
          </div>
        ) : null}

        {/* Workload lines */}
        <div className="space-y-4">
          {lines.map((line, index) => {
            const baseId = `${formInstanceId}-${line.id}`;
            const providerModels = getModelsForProvider(line.providerId);
            const selectedModel = getModelPricing(line.modelId);
            const lineDraft = numericDrafts[line.id];
            const requestError = normalizeNumericInput(
              lineDraft?.requestsPerMonth ?? line.requestsPerMonth,
              "requestsPerMonth",
            ).error;
            const inputTokensError = normalizeNumericInput(
              lineDraft?.avgInputTokens ?? line.avgInputTokens,
              "avgInputTokens",
            ).error;
            const outputTokensError = normalizeNumericInput(
              lineDraft?.avgOutputTokens ?? line.avgOutputTokens,
              "avgOutputTokens",
            ).error;
            const lineNotices = clampNotices[line.id];
            const repeatedPrefixPct = Math.round(
              line.repeatedPrefixShare * 100,
            );
            const batchPct = Math.round(line.batchShare * 100);
            const inferredBadge = (field: InferredWorkloadField) =>
              line.inferredFields?.includes(field) ? (
                <span
                  key={field}
                  data-inferred-field={field}
                  aria-label={`${field} inferred by AI`}
                  title="This value was inferred by AI. Review it before calculating savings."
                  className="inline-flex items-center rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-800 dark:border-violet-700 dark:bg-violet-950/50 dark:text-violet-200"
                >
                  AI inferred
                </span>
              ) : null;

            return (
              <section
                key={line.id}
                aria-labelledby={`${baseId}-heading`}
                className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="mb-4 flex flex-col gap-3 border-b border-zinc-100 pb-4 sm:flex-row sm:items-end sm:justify-between dark:border-zinc-800/80">
                  <div className="min-w-0 flex-1">
                    <h2 id={`${baseId}-heading`} className="sr-only">
                      Workload line {index + 1}: {line.label}
                    </h2>
                    <label
                      htmlFor={`${baseId}-label`}
                      className="mb-1.5 flex items-center gap-2 text-xs font-medium tracking-wide text-zinc-600 uppercase dark:text-zinc-400"
                    >
                      Workload label
                      {inferredBadge("label")}
                    </label>
                    <input
                      id={`${baseId}-label`}
                      type="text"
                      maxLength={120}
                      value={line.label}
                      onChange={(event) => {
                        const value = event.target.value;
                        updateLine(line.id, (current) => ({
                          ...current,
                          label: value,
                        }));
                      }}
                      onBlur={() => {
                        updateLine(line.id, (current) =>
                          sanitizeWorkloadLine(current, current.id),
                        );
                      }}
                      placeholder="e.g. Customer support chat"
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-300 dark:focus-visible:ring-zinc-300/20"
                    />
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDuplicateLine(line.id)}
                      className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      Duplicate
                    </button>
                    <button
                      type="button"
                      disabled={lines.length === 1}
                      onClick={() => handleRemoveLine(line.id)}
                      className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-zinc-300 disabled:hover:bg-white disabled:hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-red-800 dark:hover:bg-red-950/40 dark:hover:text-red-300 dark:disabled:hover:border-zinc-700 dark:disabled:hover:bg-zinc-900 dark:disabled:hover:text-zinc-200"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {/* Provider */}
                  <div>
                    <label
                      htmlFor={`${baseId}-provider`}
                      className="mb-1.5 flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Provider
                      {inferredBadge("providerId")}
                    </label>
                    <select
                      id={`${baseId}-provider`}
                      value={line.providerId}
                      onChange={(event) => {
                        const nextProviderId = event.target.value as ProviderId;
                        const nextModelId =
                          getDefaultModelForProvider(nextProviderId);
                        updateLine(line.id, (current) => ({
                          ...current,
                          providerId: nextProviderId,
                          modelId: nextModelId,
                        }));
                      }}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus-visible:ring-zinc-300/20"
                    >
                      {PROVIDER_LIST.map((provider) => (
                        <option key={provider.id} value={provider.id}>
                          {provider.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Model */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`${baseId}-model`}
                          className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
                        >
                          Current model
                        </label>
                        {inferredBadge("modelId")}
                      </div>
                      {selectedModel?.needsManualCheck ? (
                        <span
                          title="Hosted open-weight pricing could not be directly verified and may require a manual check."
                          className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200"
                        >
                          Manual check
                        </span>
                      ) : null}
                    </div>
                    <select
                      id={`${baseId}-model`}
                      value={line.modelId}
                      onChange={(event) => {
                        const nextModelId = event.target.value;
                        updateLine(line.id, (current) => ({
                          ...current,
                          modelId:
                            resolveModelForProvider(
                              current.providerId,
                              nextModelId,
                            ) ?? getDefaultModelForProvider(current.providerId),
                        }));
                      }}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus-visible:ring-zinc-300/20"
                    >
                      {providerModels.map((model) => (
                        <option key={model.id} value={model.id}>
                          {model.name} ({model.sizeTier}; {model.qualityTier} quality)
                        </option>
                      ))}
                    </select>
                    {Object.entries(
                      PROVIDERS[line.providerId].unsupportedModelTiers ?? {},
                    ).map(([tier, reason]) => (
                      <p
                        key={tier}
                        role="note"
                        className="mt-1 text-xs text-amber-800 dark:text-amber-300"
                      >
                        No {tier} model available: {reason}
                      </p>
                    ))}
                  </div>

                  {/* Task type */}
                  <div>
                    <label
                      htmlFor={`${baseId}-task`}
                      className="mb-1.5 flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Task type
                      {inferredBadge("taskType")}
                    </label>
                    <select
                      id={`${baseId}-task`}
                      value={line.taskType}
                      onChange={(event) => {
                        const nextTask = event.target.value as TaskType;
                        updateLine(line.id, (current) => ({
                          ...current,
                          taskType: nextTask,
                        }));
                      }}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus-visible:ring-zinc-300/20"
                    >
                      {TASK_TYPES.map((task) => (
                        <option key={task} value={task}>
                          {task}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Requests per month + quick presets */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label
                        htmlFor={`${baseId}-requests`}
                        className="flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        Requests / month
                        {inferredBadge("requestsPerMonth")}
                      </label>
                      <div
                        className="flex items-center gap-1"
                        role="group"
                        aria-label={`Monthly request presets for ${line.label}`}
                      >
                        {REQUEST_PRESETS.map((preset) => {
                          const isActive =
                            line.requestsPerMonth === preset.value &&
                            lineDraft?.requestsPerMonth === undefined;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              aria-pressed={isActive}
                              onClick={() => {
                                clearLineDraftField(
                                  line.id,
                                  "requestsPerMonth",
                                );
                                setLineNotice(
                                  line.id,
                                  "requestsPerMonth",
                                  null,
                                );
                                updateLine(line.id, (current) => ({
                                  ...current,
                                  requestsPerMonth: preset.value,
                                }));
                              }}
                              className={`rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100 ${
                                isActive
                                  ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                                  : "border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <input
                      id={`${baseId}-requests`}
                      type="number"
                      min={1}
                      max={Number.MAX_SAFE_INTEGER}
                      step={1}
                      inputMode="numeric"
                      aria-invalid={
                        showValidationErrors && Boolean(requestError)
                      }
                      aria-describedby={
                        showValidationErrors && requestError
                          ? `${baseId}-requests-error`
                          : undefined
                      }
                      value={
                        lineDraft?.requestsPerMonth ??
                        String(line.requestsPerMonth)
                      }
                      onChange={(event) =>
                        handleNumericInputChange(
                          line.id,
                          "requestsPerMonth",
                          event.target.value,
                        )
                      }
                      onBlur={() =>
                        handleNumericBlur(line.id, "requestsPerMonth")
                      }
                      className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-zinc-900 tabular-nums focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus-visible:ring-zinc-300/20 ${
                        showValidationErrors && requestError
                          ? "border-red-500 dark:border-red-500"
                          : "border-zinc-300 dark:border-zinc-700"
                      }`}
                    />
                    {showValidationErrors && requestError ? (
                      <p
                        id={`${baseId}-requests-error`}
                        role="alert"
                        className="mt-1 text-xs text-red-700 dark:text-red-300"
                      >
                        {requestError}
                      </p>
                    ) : null}
                    {lineNotices?.requestsPerMonth ? (
                      <p
                        role="status"
                        className="mt-1 text-xs text-amber-800 dark:text-amber-300"
                      >
                        {lineNotices.requestsPerMonth}
                      </p>
                    ) : null}
                  </div>

                  {/* Avg input tokens */}
                  <div>
                    <label
                      htmlFor={`${baseId}-input-tokens`}
                      className="mb-1.5 flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Avg input tokens / request
                      {inferredBadge("avgInputTokens")}
                    </label>
                    <input
                      id={`${baseId}-input-tokens`}
                      type="number"
                      min={0}
                      max={Number.MAX_SAFE_INTEGER}
                      step={1}
                      inputMode="numeric"
                      aria-invalid={
                        showValidationErrors && Boolean(inputTokensError)
                      }
                      aria-describedby={
                        showValidationErrors && inputTokensError
                          ? `${baseId}-input-tokens-error`
                          : undefined
                      }
                      value={
                        lineDraft?.avgInputTokens ?? String(line.avgInputTokens)
                      }
                      onChange={(event) =>
                        handleNumericInputChange(
                          line.id,
                          "avgInputTokens",
                          event.target.value,
                        )
                      }
                      onBlur={() =>
                        handleNumericBlur(line.id, "avgInputTokens")
                      }
                      className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-zinc-900 tabular-nums focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus-visible:ring-zinc-300/20 ${
                        showValidationErrors && inputTokensError
                          ? "border-red-500 dark:border-red-500"
                          : "border-zinc-300 dark:border-zinc-700"
                      }`}
                    />
                    {showValidationErrors && inputTokensError ? (
                      <p
                        id={`${baseId}-input-tokens-error`}
                        role="alert"
                        className="mt-1 text-xs text-red-700 dark:text-red-300"
                      >
                        {inputTokensError}
                      </p>
                    ) : null}
                    {lineNotices?.avgInputTokens ? (
                      <p
                        role="status"
                        className="mt-1 text-xs text-amber-800 dark:text-amber-300"
                      >
                        {lineNotices.avgInputTokens}
                      </p>
                    ) : null}
                  </div>

                  {/* Avg output tokens */}
                  <div>
                    <label
                      htmlFor={`${baseId}-output-tokens`}
                      className="mb-1.5 flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Avg output tokens / request
                      {inferredBadge("avgOutputTokens")}
                    </label>
                    <input
                      id={`${baseId}-output-tokens`}
                      type="number"
                      min={0}
                      max={Number.MAX_SAFE_INTEGER}
                      step={1}
                      inputMode="numeric"
                      aria-invalid={
                        showValidationErrors && Boolean(outputTokensError)
                      }
                      aria-describedby={
                        showValidationErrors && outputTokensError
                          ? `${baseId}-output-tokens-error`
                          : undefined
                      }
                      value={
                        lineDraft?.avgOutputTokens ??
                        String(line.avgOutputTokens)
                      }
                      onChange={(event) =>
                        handleNumericInputChange(
                          line.id,
                          "avgOutputTokens",
                          event.target.value,
                        )
                      }
                      onBlur={() =>
                        handleNumericBlur(line.id, "avgOutputTokens")
                      }
                      className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-zinc-900 tabular-nums focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300 dark:focus-visible:ring-zinc-300/20 ${
                        showValidationErrors && outputTokensError
                          ? "border-red-500 dark:border-red-500"
                          : "border-zinc-300 dark:border-zinc-700"
                      }`}
                    />
                    {showValidationErrors && outputTokensError ? (
                      <p
                        id={`${baseId}-output-tokens-error`}
                        role="alert"
                        className="mt-1 text-xs text-red-700 dark:text-red-300"
                      >
                        {outputTokensError}
                      </p>
                    ) : null}
                    {lineNotices?.avgOutputTokens ? (
                      <p
                        role="status"
                        className="mt-1 text-xs text-amber-800 dark:text-amber-300"
                      >
                        {lineNotices.avgOutputTokens}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Quality requirement segmented radio group */}
                <fieldset className="mt-5">
                  <legend className="mb-2 flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    Quality requirement
                    {inferredBadge("qualityRequirement")}
                  </legend>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {QUALITY_REQUIREMENTS.map((requirement, reqIndex) => {
                      const radioId = `${baseId}-quality-${reqIndex}`;
                      const checked = line.qualityRequirement === requirement;
                      return (
                        <label
                          key={requirement}
                          htmlFor={radioId}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-zinc-900 dark:has-[:focus-visible]:outline-zinc-100 ${
                            checked
                              ? "border-zinc-900 bg-zinc-900 font-medium text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                              : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                          }`}
                        >
                          <input
                            id={radioId}
                            type="radio"
                            name={`${baseId}-quality`}
                            value={requirement}
                            checked={checked}
                            onChange={(event) => {
                              const nextQuality = event.target
                                .value as QualityRequirement;
                              updateLine(line.id, (current) => ({
                                ...current,
                                qualityRequirement: nextQuality,
                              }));
                            }}
                            className="h-4 w-4 accent-current"
                          />
                          <span>{requirement}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Sliders: repeatedPrefixShare & batchShare */}
                <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <label
                        htmlFor={`${baseId}-prefix-range`}
                        className="flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        Repeated prefix share (%)
                        {inferredBadge("repeatedPrefixShare")}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <label
                          htmlFor={`${baseId}-prefix-number`}
                          className="sr-only"
                        >
                          Repeated prefix share percentage
                        </label>
                        <input
                          id={`${baseId}-prefix-number`}
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          inputMode="numeric"
                          aria-describedby={`${baseId}-prefix-help`}
                          value={repeatedPrefixPct}
                          onChange={(event) =>
                            handleSharePercentChange(
                              line.id,
                              "repeatedPrefixShare",
                              event.target.value,
                            )
                          }
                          className="w-20 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-right text-sm text-zinc-900 tabular-nums focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300"
                        />
                        <span
                          aria-hidden="true"
                          className="text-xs text-zinc-500 dark:text-zinc-400"
                        >
                          %
                        </span>
                      </div>
                    </div>
                    <input
                      id={`${baseId}-prefix-range`}
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      aria-describedby={`${baseId}-prefix-help`}
                      value={repeatedPrefixPct}
                      onChange={(event) =>
                        handleSharePercentChange(
                          line.id,
                          "repeatedPrefixShare",
                          event.target.value,
                        )
                      }
                      className="w-full cursor-pointer accent-zinc-900 dark:accent-zinc-100"
                    />
                    <p
                      id={`${baseId}-prefix-help`}
                      className="mt-1 text-xs text-zinc-600 dark:text-zinc-400"
                    >
                      System prompt or shared RAG context
                    </p>
                    {lineNotices?.repeatedPrefixShare ? (
                      <p
                        role="status"
                        className="mt-1 text-xs text-amber-800 dark:text-amber-300"
                      >
                        {lineNotices.repeatedPrefixShare}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <label
                        htmlFor={`${baseId}-batch-range`}
                        className="flex items-center gap-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        Batch-eligible share (%)
                        {inferredBadge("batchShare")}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <label
                          htmlFor={`${baseId}-batch-number`}
                          className="sr-only"
                        >
                          Batch-eligible share percentage
                        </label>
                        <input
                          id={`${baseId}-batch-number`}
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          inputMode="numeric"
                          aria-describedby={`${baseId}-batch-help`}
                          value={batchPct}
                          onChange={(event) =>
                            handleSharePercentChange(
                              line.id,
                              "batchShare",
                              event.target.value,
                            )
                          }
                          className="w-20 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-right text-sm text-zinc-900 tabular-nums focus:border-zinc-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300"
                        />
                        <span
                          aria-hidden="true"
                          className="text-xs text-zinc-500 dark:text-zinc-400"
                        >
                          %
                        </span>
                      </div>
                    </div>
                    <input
                      id={`${baseId}-batch-range`}
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      aria-describedby={`${baseId}-batch-help`}
                      value={batchPct}
                      onChange={(event) =>
                        handleSharePercentChange(
                          line.id,
                          "batchShare",
                          event.target.value,
                        )
                      }
                      className="w-full cursor-pointer accent-zinc-900 dark:accent-zinc-100"
                    />
                    <p
                      id={`${baseId}-batch-help`}
                      className="mt-1 text-xs text-zinc-600 dark:text-zinc-400"
                    >
                      ≤24h async jobs
                    </p>
                    {lineNotices?.batchShare ? (
                      <p
                        role="status"
                        className="mt-1 text-xs text-amber-800 dark:text-amber-300"
                      >
                        {lineNotices.batchShare}
                      </p>
                    ) : null}
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        {/* Submit bar */}
        <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Changes auto-save locally and sync to your shareable URL.
          </p>
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400 dark:focus-visible:outline-emerald-400"
          >
            Calculate savings
          </button>
        </div>
      </form>
    );
  },
);

WorkloadForm.displayName = "WorkloadForm";
