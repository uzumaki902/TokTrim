export const DAILY_LLM_CAP_USD = 5.0;
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX_REQUESTS = 10;
export const DEFAULT_GEMINI_MAX_OUTPUT_TOKENS = 2048;

export interface GeminiPricingRates {
  inputUsdPer1MTokens: number;
  outputUsdPer1MTokens: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface SpendLedgerStore {
  /** Atomically reserves `estimatedUsd` for `utcDate` (YYYY-MM-DD) if within `capUsd`. */
  reserveSpend(params: {
    utcDate: string;
    estimatedUsd: number;
    capUsd: number;
  }): Promise<{ allowed: boolean; projectedSpendUsd: number }>;
}

export interface RateLimitStore {
  consume(params: {
    key: string;
    windowMs: number;
    maxRequests: number;
    nowMs: number;
  }): Promise<RateLimitResult>;
}

export interface IntakeGuardResult {
  ok: boolean;
  status: number;
  fallback: boolean;
  reason?: "rate_limited" | "daily_cap_reached" | "ledger_unavailable";
  message?: string;
  retryAfterSeconds?: number;
  projectedSpendUsd?: number;
}

export function getUtcDateKey(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  return "unknown";
}

/**
 * Worst-case token cost estimate (~4 chars/token for text + fixed prompt overhead).
 */
export function estimateWorstCaseGeminiCallUsd(params: {
  inputTextLength: number;
  systemPromptChars: number;
  maxOutputTokens?: number;
  rates: GeminiPricingRates;
}): number {
  const maxOutputTokens =
    params.maxOutputTokens ?? DEFAULT_GEMINI_MAX_OUTPUT_TOKENS;
  const estimatedInputTokens = Math.ceil(
    (Math.max(0, params.inputTextLength) +
      Math.max(0, params.systemPromptChars)) /
      4,
  );
  const inputCost =
    (estimatedInputTokens / 1_000_000) * params.rates.inputUsdPer1MTokens;
  const outputCost =
    (maxOutputTokens / 1_000_000) * params.rates.outputUsdPer1MTokens;
  return Number((inputCost + outputCost).toFixed(8));
}

export async function enforceIntakeGuardrails(params: {
  headers: Headers;
  scope: "intake" | "lead";
  inputTextLength: number;
  systemPromptChars: number;
  rates: GeminiPricingRates;
  rateLimitStore: RateLimitStore;
  spendLedgerStore?: SpendLedgerStore;
  capUsd?: number;
  nowMs?: number;
}): Promise<IntakeGuardResult> {
  const nowMs = params.nowMs ?? Date.now();
  const ip = extractClientIp(params.headers);
  const rateResult = await params.rateLimitStore.consume({
    key: `${params.scope}:${ip}`,
    windowMs: RATE_LIMIT_WINDOW_MS,
    maxRequests: RATE_LIMIT_MAX_REQUESTS,
    nowMs,
  });

  if (!rateResult.allowed) {
    return {
      ok: false,
      status: 429,
      fallback: true,
      reason: "rate_limited",
      retryAfterSeconds: rateResult.retryAfterSeconds,
      message: `Too many requests. Please wait ${rateResult.retryAfterSeconds}s and try again.`,
    };
  }

  if (params.scope === "lead") {
    return { ok: true, status: 200, fallback: false };
  }

  const capUsd = params.capUsd ?? DAILY_LLM_CAP_USD;
  const estimatedUsd = estimateWorstCaseGeminiCallUsd({
    inputTextLength: params.inputTextLength,
    systemPromptChars: params.systemPromptChars,
    rates: params.rates,
  });

  if (!params.spendLedgerStore) {
    return {
      ok: false,
      status: 503,
      fallback: true,
      reason: "ledger_unavailable",
      message:
        "Daily spend ledger is unavailable; falling back to manual workload entry.",
    };
  }

  try {
    const reservation = await params.spendLedgerStore.reserveSpend({
      utcDate: getUtcDateKey(nowMs),
      estimatedUsd,
      capUsd,
    });

    if (!reservation.allowed || reservation.projectedSpendUsd > capUsd) {
      return {
        ok: false,
        status: 429,
        fallback: true,
        reason: "daily_cap_reached",
        projectedSpendUsd: reservation.projectedSpendUsd,
        message:
          "Daily LLM spend cap ($5/day) reached; use the manual workload form.",
      };
    }

    return {
      ok: true,
      status: 200,
      fallback: false,
      projectedSpendUsd: reservation.projectedSpendUsd,
    };
  } catch {
    return {
      ok: false,
      status: 503,
      fallback: true,
      reason: "ledger_unavailable",
      message:
        "Could not verify daily spend cap; falling back to manual workload entry.",
    };
  }
}
